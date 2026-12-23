package api

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/tim72117/evoleap/internal/store"
)

// retryLiveStore 讓前 failN 次寫入(存專案、刪除、記目前專案各自計)失敗,之後成功。
type retryLiveStore struct {
	mu                            sync.Mutex
	failDel, failCur              int
	failN                         int
	saveCalls, delCalls, curCalls int
	saved                         map[string]store.LiveProject
	deleted                       map[string]bool
	current                       map[string]string
	loadItems                     []store.LiveProject
}

func newRetryStore(failN int) *retryLiveStore {
	return &retryLiveStore{failN: failN, saved: map[string]store.LiveProject{}, deleted: map[string]bool{}, current: map[string]string{}}
}

func (f *retryLiveStore) LoadLiveProjects(ctx context.Context, userID string) ([]store.LiveProject, string, error) {
	return f.loadItems, "", nil
}
func (f *retryLiveStore) SaveLiveProject(ctx context.Context, p store.LiveProject) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.saveCalls++
	if f.saveCalls <= f.failN {
		return errors.New("db down")
	}
	f.saved[p.ID] = p
	return nil
}
func (f *retryLiveStore) DeleteLiveProject(ctx context.Context, userID, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.delCalls++
	if f.delCalls <= f.failN || f.delCalls <= f.failDel {
		return errors.New("db down")
	}
	f.deleted[id] = true
	return nil
}
func (f *retryLiveStore) SetLiveCurrent(ctx context.Context, userID, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.curCalls++
	if f.curCalls <= f.failN || f.curCalls <= f.failCur {
		return errors.New("db down")
	}
	f.current[userID] = id
	return nil
}

// 刪除專案、切換目前專案寫入失敗時會重試,但有次數上限。
func TestLiveFlushRetriesDeleteAndCurrent(t *testing.T) {
	st := newRetryStore(0)
	l := newLiveScripts()
	l.persist = st
	list, err := l.createDoc("A", "第二支", false)
	if err != nil {
		t.Fatal(err)
	}
	second := list.Current
	l.flush(true) // 先把建立的寫完(前 2 次失敗的額度由各類別各自計)
	l.flush(true)
	l.flush(true)
	first := ""
	for _, d := range l.listDocs("A").Items {
		if d.ID != second {
			first = d.ID
		}
	}
	if _, err := l.deleteDoc("A", second); err != nil {
		t.Fatal(err)
	}
	st.mu.Lock()
	st.failDel, st.failCur = st.delCalls+1, st.curCalls+1 // 各失敗一次(背景計時器若搶先跑也只會吃掉這一次)
	st.mu.Unlock()
	for i := 0; i < 3; i++ {
		l.flush(false)
	}
	st.mu.Lock()
	defer st.mu.Unlock()
	if !st.deleted[second] {
		t.Errorf("刪除失敗一次後沒有重試成功: calls=%d", st.delCalls)
	}
	if st.current["A"] != first {
		t.Errorf("目前專案沒有寫成 %s: %v", first, st.current)
	}
}

func TestLiveFlushRetryHasLimit(t *testing.T) {
	st := newRetryStore(1000)
	l := newLiveScripts()
	l.persist = st
	if _, err := l.createDoc("A", "x", false); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 10; i++ {
		l.flush(false)
	}
	if l.pendingCount() != 0 {
		t.Errorf("超過重試上限後應放棄: pending=%d", l.pendingCount())
	}
	l.stop()
}

// 關機時的 FlushLive 失敗一次會再試一次。
func TestFlushLiveRetriesOnShutdown(t *testing.T) {
	st := newRetryStore(1)
	l := newLiveScripts()
	l.persist = st
	if _, err := l.createDoc("A", "x", false); err != nil {
		t.Fatal(err)
	}
	s := &Server{live: l}
	s.FlushLive()
	st.mu.Lock()
	n := len(st.saved)
	st.mu.Unlock()
	if n == 0 || l.pendingCount() != 0 {
		t.Errorf("關機寫入沒有補寫: saved=%d pending=%d", n, l.pendingCount())
	}
}

// 資料庫裡的 JSON 壞掉:不默默退回預設值蓋掉原資料,不寫回。
func TestLiveCorruptProjectNotOverwritten(t *testing.T) {
	st := newRetryStore(0)
	st.loadItems = []store.LiveProject{{ID: "bad1", UserID: "A", Name: "壞的", Script: `{not json`, Settings: `{}`}}
	l := newLiveScripts()
	l.persist = st
	if _, err := l.update("A", func(s map[string]any) (map[string]any, error) {
		s["title"] = "改了"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	l.flush(true)
	st.mu.Lock()
	defer st.mu.Unlock()
	if _, ok := st.saved["bad1"]; ok {
		t.Error("壞掉的專案被寫回資料庫,原資料會被蓋掉")
	}
}
