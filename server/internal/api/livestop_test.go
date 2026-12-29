package api

import (
	"context"
	"database/sql"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// countLiveStore 記錄寫入次數,並可指定寫入的錯誤。
type countLiveStore struct {
	mu    sync.Mutex
	saves int
	err   error
}

func (s *countLiveStore) LoadLiveProjects(ctx context.Context, userID string) ([]store.LiveProject, string, error) {
	return nil, "", nil
}
func (s *countLiveStore) SaveLiveProject(ctx context.Context, p store.LiveProject) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.saves++
	return s.err
}
func (s *countLiveStore) DeleteLiveProject(ctx context.Context, userID, id string) error { return nil }
func (s *countLiveStore) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.saves
}

func touchLive(t *testing.T, l *liveScripts) {
	t.Helper()
	items := l.listDocs("A").Items
	id := ""
	if len(items) > 0 {
		id = items[0].ID
	} else {
		id = mustDoc(t, l, "A")
	}
	if _, err := l.update("A", id, func(s map[string]any) (map[string]any, error) { s["title"] = "x"; return s, nil }); err != nil {
		t.Fatal(err)
	}
}

// stop 會先把待寫的寫完,而且之後不再排計時器。
func TestLiveStopFlushesAndStopsScheduling(t *testing.T) {
	st := &countLiveStore{}
	l := newLiveScripts()
	l.persist = st
	touchLive(t, l)
	l.stop()
	n := st.count()
	if n == 0 {
		t.Fatal("stop 應先把待寫的寫完")
	}
	touchLive(t, l)
	l.pendMu.Lock()
	timer := l.pend.timer
	l.pendMu.Unlock()
	if timer != nil {
		t.Error("stop 之後不該再排寫回")
	}
	time.Sleep(50 * time.Millisecond)
	if st.count() != n {
		t.Error("stop 之後不該再寫資料庫")
	}
}

// 資料庫已關閉:放棄,不排 5 秒重試。
func TestLiveFlushGivesUpWhenDatabaseClosed(t *testing.T) {
	for _, e := range []error{sql.ErrConnDone, errors.New("sql: database is closed"), context.Canceled} {
		st := &countLiveStore{err: e}
		l := newLiveScripts()
		l.persist = st
		touchLive(t, l)
		l.flush(false)
		l.pendMu.Lock()
		timer, dirty := l.pend.timer, len(l.pend.dirty)
		l.pendMu.Unlock()
		if timer != nil || dirty != 0 {
			t.Errorf("%v: 不該重試 timer=%v dirty=%d", e, timer != nil, dirty)
		}
		l.stop()
	}
	// 一般錯誤仍要重試(正式機行為不變)
	st := &countLiveStore{err: errors.New("boom")}
	l := newLiveScripts()
	l.persist = st
	touchLive(t, l)
	l.flush(false)
	l.pendMu.Lock()
	timer, dirty := l.pend.timer, len(l.pend.dirty)
	l.pendMu.Unlock()
	// 建立改動時可能已排了一次背景寫回(與這裡的 flush 各算一次嘗試,最多 3 次),所以不能只看計時器:
	// 只要已經重試過(寫入超過 1 次),或還有重試排著(計時器或待寫清單),都算「一般錯誤仍重試」。
	if st.count() < 2 && timer == nil && dirty == 0 {
		t.Errorf("一般錯誤應重試:寫入 %d 次、timer=%v、dirty=%d", st.count(), timer != nil, dirty)
	}
	l.stop()
}

// 閒置回收:寫回完成、沒人連著、閒置夠久才釋放;有頁面連著、有待寫回的、還沒閒置夠久的都不釋放。
func TestLiveEvictIdle(t *testing.T) {
	defer func(d time.Duration) { liveIdleEvict = d }(liveIdleEvict)
	liveIdleEvict = time.Minute
	st := &countLiveStore{}
	l := newLiveScripts()
	l.persist = st
	touchLive(t, l)
	l.flush(true) // 先把背景寫回收乾淨(建立專案會排一次馬上寫,改動會排延遲寫,時序不固定)
	future := time.Now().Add(2 * time.Minute)
	// 直接標記一個待寫回的專案(不靠計時器,測試才穩定)
	l.mu.Lock()
	lib := l.users["A"].lib
	l.mu.Unlock()
	var doc *liveDoc
	for _, d := range lib.items {
		doc = d
	}
	l.pendMu.Lock()
	l.pend.dirty[doc] = 0
	l.pendMu.Unlock()
	if l.evictIdle("A", future) {
		t.Fatal("有待寫回的改動不能釋放")
	}
	l.pendMu.Lock()
	delete(l.pend.dirty, doc)
	l.pendMu.Unlock()
	if l.evictIdle("A", time.Now()) {
		t.Fatal("還沒閒置夠久不能釋放")
	}
	id := l.listDocs("A").Items[0].ID
	_, _, _, cancel, err := l.subscribe("A", id)
	if err != nil {
		t.Fatal(err)
	}
	if l.evictIdle("A", future) {
		t.Fatal("有頁面連著不能釋放")
	}
	liveReconnectGrace = 0
	cancel()
	if !l.evictIdle("A", future) {
		t.Fatal("寫回完成、沒人連著、閒置夠久,應該釋放")
	}
	l.mu.Lock()
	lib = l.users["A"].lib
	l.mu.Unlock()
	if lib != nil {
		t.Fatal("釋放後記憶體不該留專案庫")
	}
	// 下次用到會重新從資料庫載入(這個假資料庫沒有資料,載入成空的專案庫)
	if got := len(l.listDocs("A").Items); got != 0 {
		t.Fatalf("重新載入後專案數 = %d", got)
	}
}

// volatile(資料庫讀取失敗、只有記憶體一份)的專案庫不能釋放。
func TestLiveEvictSkipsVolatile(t *testing.T) {
	l := newLiveScripts()
	l.persist = &countLiveStore{}
	mustDoc(t, l, "V")
	l.mu.Lock()
	l.users["V"].lib.volatile = true
	l.mu.Unlock()
	if l.evictIdle("V", time.Now().Add(time.Hour)) {
		t.Fatal("volatile 不能釋放")
	}
}

// 掃描本身不算「使用」:用真實時間流逝(不靠未來時間)也會釋放,不會被 lastUsed 重設擋住。
func TestLiveEvictUsesRealIdleTime(t *testing.T) {
	defer func(d time.Duration) { liveIdleEvict = d }(liveIdleEvict)
	liveIdleEvict = 30 * time.Millisecond
	l := newLiveScripts()
	l.persist = &countLiveStore{}
	touchLive(t, l)
	l.flush(true)
	time.Sleep(60 * time.Millisecond)
	if n := l.sweep(time.Now()); n != 1 {
		t.Fatalf("sweep 釋放 %d 位,要 1", n)
	}
}
