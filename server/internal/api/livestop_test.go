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
func (s *countLiveStore) SetLiveCurrent(ctx context.Context, userID, id string) error   { return nil }
func (s *countLiveStore) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.saves
}

func touchLive(t *testing.T, l *liveScripts) {
	t.Helper()
	if _, err := l.update("A", func(s map[string]any) (map[string]any, error) { s["title"] = "x"; return s, nil }); err != nil {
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
