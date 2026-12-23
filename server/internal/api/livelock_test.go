package api

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// slowLiveStore 是假資料庫:讀某位使用者的專案時卡住,直到 release 被關閉。
type slowLiveStore struct {
	slowUser string
	entered  chan struct{}
	release  chan struct{}
	mu       sync.Mutex
	saved    map[string]store.LiveProject
}

func (s *slowLiveStore) LoadLiveProjects(ctx context.Context, userID string) ([]store.LiveProject, string, error) {
	if userID == s.slowUser {
		close(s.entered)
		<-s.release
	}
	return nil, "", nil
}

func (s *slowLiveStore) SaveLiveProject(ctx context.Context, p store.LiveProject) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.saved == nil {
		s.saved = map[string]store.LiveProject{}
	}
	s.saved[p.ID] = p
	return nil
}

func (s *slowLiveStore) DeleteLiveProject(ctx context.Context, userID, id string) error { return nil }
func (s *slowLiveStore) SetLiveCurrent(ctx context.Context, userID, id string) error   { return nil }

// 一位使用者第一次載入資料庫很慢,另一位使用者的請求不能被擋住。
func TestLiveLoadDoesNotBlockOtherUsers(t *testing.T) {
	st := &slowLiveStore{slowUser: "slow", entered: make(chan struct{}), release: make(chan struct{})}
	l := newLiveScripts()
	l.persist = st

	done := make(chan struct{})
	go func() {
		l.get("slow")
		close(done)
	}()
	select {
	case <-st.entered:
	case <-time.After(2 * time.Second):
		t.Fatal("slow 使用者沒有開始載入")
	}

	other := make(chan liveSnapshot, 1)
	go func() { other <- l.get("fast") }()
	select {
	case snap := <-other:
		if snap.DocID == "" {
			t.Fatal("fast 使用者沒有拿到專案")
		}
	case <-time.After(2 * time.Second):
		t.Fatal("slow 使用者載入資料庫時,fast 使用者被擋住了")
	}

	// 同一位使用者自己的其他請求要等載入完成,而且只載入一次
	second := make(chan liveSnapshot, 1)
	go func() { second <- l.get("slow") }()
	select {
	case <-second:
		t.Fatal("同一位使用者的第二個請求沒有等載入完成")
	case <-time.After(100 * time.Millisecond):
	}
	close(st.release)
	<-done
	select {
	case <-second:
	case <-time.After(2 * time.Second):
		t.Fatal("載入完成後第二個請求仍卡住")
	}
}

// 多位使用者同時改、寫回、切換專案,不能有資料競爭(用 go test -race 跑)。
func TestLiveConcurrentUsers(t *testing.T) {
	st := &slowLiveStore{slowUser: "-"}
	l := newLiveScripts()
	l.persist = st
	var wg sync.WaitGroup
	for _, u := range []string{"a", "b", "c"} {
		for range 4 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for i := range 20 {
					_, _ = l.update(u, func(s map[string]any) (map[string]any, error) {
						s["title"] = "t"
						return s, nil
					})
					if i%7 == 0 {
						_, _ = l.createDoc(u, "x", false)
					}
					_ = l.listDocs(u)
					sub, _, cancel := l.subscribe(u)
					_ = sub
					cancel()
					l.flush(false)
				}
			}()
		}
	}
	wg.Wait()
}

// flakyLiveStore 第一次讀取失敗,之後回傳一個既有專案。
type flakyLiveStore struct {
	slowLiveStore
	mu2   sync.Mutex
	calls int
}

func (s *flakyLiveStore) LoadLiveProjects(ctx context.Context, userID string) ([]store.LiveProject, string, error) {
	s.mu2.Lock()
	s.calls++
	n := s.calls
	s.mu2.Unlock()
	if n == 1 {
		return nil, "", context.DeadlineExceeded
	}
	return []store.LiveProject{{ID: "real1", UserID: userID, Name: "真的專案", Script: `{"title":"來自資料庫","cast":{},"steps":[]}`, Settings: `{}`, Version: 7}}, "real1", nil
}

// 第一次讀資料庫失敗後,沒人改過的話下一次請求要重新讀,讀成功就換成資料庫的專案,開著的頁面跟著搬過去。
func TestLiveReloadsAfterFailedLoad(t *testing.T) {
	st := &flakyLiveStore{}
	l := newLiveScripts()
	l.persist = st

	sub, first, cancel := l.subscribe("u")
	defer cancel()
	if first.DocName == "真的專案" {
		t.Fatal("第一次讀取應該失敗,拿到的是暫時的預設專案")
	}
	// 還沒過重試間隔:不會重讀
	if l.get("u").DocName == "真的專案" {
		t.Fatal("太快重試了")
	}
	// 把失敗時間往前調,等於過了重試間隔
	l.userOf("u").lib.failedAt = time.Now().Add(-time.Minute)
	got := l.get("u")
	if got.DocName != "真的專案" || got.Version != 7 {
		t.Fatalf("重試後應該是資料庫的專案,得到 %q v%d", got.DocName, got.Version)
	}
	select {
	case snap := <-sub.scripts:
		if snap.DocName != "真的專案" {
			t.Fatalf("頁面收到的是 %q", snap.DocName)
		}
	case <-time.After(time.Second):
		t.Fatal("開著的頁面沒有收到資料庫的專案")
	}
	if sub.owner != l.userOf("u").cur {
		t.Fatal("訂閱沒有搬到新的專案上")
	}
}

// volatile 期間已經有人改過就不再重載,免得蓋掉只在記憶體的改動。
func TestLiveNoReloadAfterEditWhileVolatile(t *testing.T) {
	st := &flakyLiveStore{}
	l := newLiveScripts()
	l.persist = st
	_ = l.get("u") // 讀取失敗,進入 volatile
	if _, err := l.update("u", func(s map[string]any) (map[string]any, error) {
		s["title"] = "只在記憶體"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	l.userOf("u").lib.failedAt = time.Now().Add(-time.Minute)
	if got := l.get("u"); got.DocName == "真的專案" || got.Script["title"] != "只在記憶體" {
		t.Fatalf("改過之後不該被資料庫的專案蓋掉: %q %v", got.DocName, got.Script["title"])
	}
}
