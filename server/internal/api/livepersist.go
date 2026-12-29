package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"strings"
	"time"

	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本專案的資料庫存放。記憶體(liveScripts)仍是工作副本,所有讀寫與推播都走它;
// 這裡只負責把改動寫回資料庫(去抖合併)、第一次用到時把一位使用者的專案庫讀進記憶體。
// 不入庫的是執行期狀態:報告、時間表、截圖請求、SSE 訂閱、等風格選擇的喚醒。
//
// 寫回規則:腳本、素材、設定檔、風格選擇改了 → 合併 liveFlushDelay 後寫;建立、改名、刪除 → 馬上寫(背景)。
// 寫入失敗(專案、刪除都一樣)最多重試 liveFlushRetries 次,仍失敗就記 log 放棄(記憶體仍是最新的,下一次改動會再寫)。
// 關機時的 FlushLive 不受次數限制:失敗的批次會再寫一次,仍失敗就記 log 說明丟了哪些。
// 資料庫裡的 JSON 欄位壞掉的專案(corrupt)只放記憶體、永遠不寫回,免得用預設值蓋掉原資料。
// 讀取失敗時這位使用者的專案庫先只放記憶體(volatile),不寫回,免得用預設專案蓋掉資料庫裡的東西;
// 之後的請求隔 liveRetryAfter 會再試著讀,讀成功就換成資料庫的專案庫(訂閱的頁面跟著搬過去)。
// 只有 volatile 期間已經有人改過(touched)時不再換,免得蓋掉那些只在記憶體的改動。

const (
	liveFlushDelay   = 1500 * time.Millisecond
	liveFlushRetries = 3
	liveDBTimeout    = 15 * time.Second
	// 讀取失敗後,下一次請求隔多久再試著讀;重試時的逾時比第一次短,免得資料庫掛住時每個請求都卡很久
	liveRetryAfter   = 3 * time.Second
	liveRetryTimeout = 3 * time.Second
)

// liveStore 是專案庫要用到的資料庫功能(*store.Store 實作)。
type liveStore interface {
	LoadLiveProjects(ctx context.Context, userID string) ([]store.LiveProject, string, error)
	SaveLiveProject(ctx context.Context, p store.LiveProject) error
	DeleteLiveProject(ctx context.Context, userID, id string) error
}

// liveGone 是等著從資料庫刪掉的專案。
type liveGone struct {
	userID, id string
	tries      int // 已失敗次數
}

// livePending 是還沒寫進資料庫的改動;一律在持有 pendMu 時讀寫(pendMu 是最內層的鎖,持有時不能再拿使用者鎖)。
type livePending struct {
	dirty map[*liveDoc]int // 專案 → 已失敗次數
	gone  []liveGone
	timer *time.Timer
	// stopped 為 true 後不再排任何寫回(含失敗重試);stop 之後只做最後一次 flush
	stopped bool
}

// livePersistGone 判斷寫回失敗是不是「資料庫已經關了或請求已取消」:這種錯重試沒有意義,直接放棄。
func livePersistGone(err error) bool {
	return errors.Is(err, sql.ErrConnDone) || errors.Is(err, context.Canceled) ||
		strings.Contains(err.Error(), "database is closed")
}

// markDirty 標記這個專案有改動要寫回;immediate 為 true 時馬上排一次(不等合併)。呼叫時要持有這位使用者的鎖。
func (d *liveDoc) markDirty(immediate bool) {
	if d.lib == nil || d.lib.l == nil {
		return
	}
	if d.lib.volatile {
		d.lib.touched = true
		return
	}
	if d.corrupt {
		return // 資料庫裡的內容讀不懂,不能用記憶體的預設值蓋掉
	}
	l := d.lib.l
	if l.persist == nil {
		return
	}
	l.pendMu.Lock()
	defer l.pendMu.Unlock()
	if _, ok := l.pend.dirty[d]; !ok {
		l.pend.dirty[d] = 0
	}
	l.schedule(immediate)
}

// markGone 記下專案已刪除。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) markGone(d *liveDoc) {
	if l.persist == nil || d.lib == nil {
		return
	}
	if d.lib.volatile {
		d.lib.touched = true
		return
	}
	l.pendMu.Lock()
	defer l.pendMu.Unlock()
	delete(l.pend.dirty, d)
	l.pend.gone = append(l.pend.gone, liveGone{userID: d.lib.userID, id: d.id})
	l.schedule(true)
}

// schedule 排一次寫回。呼叫時要持有 pendMu。
func (l *liveScripts) schedule(immediate bool) {
	if l.pend.stopped {
		return
	}
	if immediate {
		if l.pend.timer != nil {
			l.pend.timer.Stop()
		}
		l.pend.timer = time.AfterFunc(0, l.flushTimer)
		return
	}
	if l.pend.timer == nil {
		l.pend.timer = time.AfterFunc(liveFlushDelay, l.flushTimer)
	}
}

// flushTimer 是計時器觸發的寫回;stop 之後已經排出去、來不及取消的計時器不再寫(stop 自己會做最後一次)。
func (l *liveScripts) flushTimer() {
	l.pendMu.Lock()
	stopped := l.pend.stopped
	l.pendMu.Unlock()
	if !stopped {
		l.flush(false)
	}
}

// toStore 把專案轉成資料庫格式。呼叫時要持有這位使用者的鎖。
func (d *liveDoc) toStore(position int) store.LiveProject {
	script, _ := json.Marshal(d.script)
	proj := d.projectSnapshot()
	if d.source != nil {
		proj[liveSourceKey] = d.source
	}
	settings, _ := json.Marshal(proj)
	choice := ""
	if d.styleChoice != nil {
		b, _ := json.Marshal(d.styleChoice)
		choice = string(b)
	}
	assets := make(map[string]store.LiveAsset, len(d.assets))
	for k, a := range d.assets {
		assets[k] = store.LiveAsset{Title: a.Title, HTML: a.HTML, CSS: a.CSS, JS: a.JS}
	}
	return store.LiveProject{ID: d.id, UserID: d.lib.userID, Name: d.name, Script: string(script), Settings: string(settings), StyleChoice: choice,
		Version: d.version, SettingsVersion: d.projectVersion, Position: position, CreatedAt: d.createdAt, UpdatedAt: d.updatedAt, Assets: assets}
}

// fromStore 把資料庫的專案轉回記憶體格式。JSON 欄位壞掉時不默默退回預設值(下次存檔會蓋掉原資料):
// 記 log、標成 corrupt(只放記憶體、不寫回),原資料留在資料庫。
func fromStore(lib *liveLib, p store.LiveProject) *liveDoc {
	d := &liveDoc{id: p.ID, name: p.Name, createdAt: p.CreatedAt, updatedAt: p.UpdatedAt, lib: lib, subs: map[*liveSub]struct{}{},
		version: p.Version, projectVersion: p.SettingsVersion}
	bad := func(field string, err error) {
		d.corrupt = true
		log.Printf("live: 專案 %s 的 %s 欄位不是合法 JSON,改用預設值並停止寫回這個專案(資料庫原資料保留): %v", p.ID, field, err)
	}
	if p.Script == "" {
		d.script = emptyLiveScript()
	} else if err := json.Unmarshal([]byte(p.Script), &d.script); err != nil {
		bad("script", err)
		d.script = emptyLiveScript()
	} else if d.script == nil {
		d.script = emptyLiveScript()
	}
	if p.Settings != "" {
		if err := json.Unmarshal([]byte(p.Settings), &d.project); err != nil {
			bad("settings", err)
			d.project = nil
		} else {
			d.source = takeLiveSource(d.project)
			if len(d.project) == 0 {
				d.project = nil
			}
		}
	}
	if p.StyleChoice != "" {
		var c liveStyleChoice
		if err := json.Unmarshal([]byte(p.StyleChoice), &c); err != nil {
			bad("style_choice", err)
		} else {
			d.styleChoice = &c
		}
	}
	if len(p.Assets) > 0 {
		d.assets = make(map[string]liveAsset, len(p.Assets))
		for k, a := range p.Assets {
			d.assets[k] = liveAsset{Title: a.Title, HTML: a.HTML, CSS: a.CSS, JS: a.JS}
		}
	}
	return d
}

// loadUser 第一次用到(或讀取失敗後的重試)時從資料庫讀一位使用者的專案庫並設成目前狀態;沒有任何專案就是空的專案庫(不補預設專案)。
// 呼叫時要持有這位使用者的鎖(u.mu):讀資料庫期間只擋同一位使用者自己的請求,不影響別人。
func (l *liveScripts) loadUser(userID string, u *liveUser) *liveLib {
	old := u.lib
	timeout := liveDBTimeout
	if old != nil {
		timeout = liveRetryTimeout
	}
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	items, _, err := l.persist.LoadLiveProjects(ctx, userID)
	if err != nil && old != nil {
		// 重試還是失敗:維持現在的記憶體專案庫,晚點再試
		log.Printf("live: 重新讀取專案仍失敗: user=%s err=%v", userID, err)
		old.failedAt = time.Now()
		return old
	}
	lib := &liveLib{items: map[string]*liveDoc{}, l: l, userID: userID}
	if err != nil {
		log.Printf("live: 讀取專案失敗(先只放記憶體,稍後再試): user=%s err=%v", userID, err)
		lib.volatile = true
		lib.failedAt = time.Now()
	}
	for _, p := range items {
		d := fromStore(lib, p)
		lib.items[d.id] = d
		lib.order = append(lib.order, d.id)
	}
	u.lib = lib
	if old != nil {
		// 重試成功:開著的頁面(SSE)從暫時的專案庫搬到資料庫的專案(同 id 的),並推新版本給它們;對不上的變成沒顯示專案
		for sub := range u.conns {
			if sub.owner == nil {
				continue
			}
			if nd := lib.items[sub.owner.id]; nd != nil {
				sub.owner = nd
				nd.subs[sub] = struct{}{}
			} else {
				sub.owner = nil
			}
		}
		for _, d := range lib.items {
			if len(d.subs) > 0 {
				d.pushScript(d.snapshot(true))
			}
		}
		l.notifyDocsLocked(userID)
	}
	return lib
}

// flush 把累積的改動寫進資料庫;同一時間只跑一個。
// 先在 pendMu 下取走待寫清單,再逐一專案鎖住它的使用者做快照,最後在不持任何鎖的情況下寫資料庫。
// 寫失敗的(專案、刪除、目前專案)放回待寫清單、5 秒後重試,每筆最多 liveFlushRetries 次;final 為 true(關機、測試收尾)時不計次數、不排計時器,由呼叫端決定要不要再跑一次。
func (l *liveScripts) flush(final bool) {
	l.flushMu.Lock()
	defer l.flushMu.Unlock()
	l.pendMu.Lock()
	l.pend.timer = nil
	retries := l.pend.dirty
	l.pend.dirty = map[*liveDoc]int{}
	gone := l.pend.gone
	l.pend.gone = nil
	l.pendMu.Unlock()

	type job struct {
		d *liveDoc
		p store.LiveProject
	}
	var jobs []job
	for d := range retries {
		unlock := l.lockUser(d.lib.userID)
		if d.lib.items[d.id] == d && !d.corrupt { // 這段時間被刪掉的專案不用存(刪除另外記在 gone)
			pos := 0
			for i, id := range d.lib.order {
				if id == d.id {
					pos = i
				}
			}
			jobs = append(jobs, job{d, d.toStore(pos)})
		}
		unlock()
	}

	ctx, cancel := context.WithTimeout(context.Background(), liveDBTimeout)
	defer cancel()
	failed := false
	for _, j := range jobs {
		if err := l.persist.SaveLiveProject(ctx, j.p); err != nil {
			log.Printf("live: 寫入專案失敗: id=%s err=%v", j.p.ID, err)
			if livePersistGone(err) {
				continue // 資料庫已關閉:不再重試
			}
			n := retries[j.d] + 1
			if final || n < liveFlushRetries {
				unlock := l.lockUser(j.d.lib.userID)
				if j.d.lib.items[j.d.id] == j.d {
					l.pendMu.Lock()
					l.pend.dirty[j.d] = n
					l.pendMu.Unlock()
					failed = true
				}
				unlock()
			}
		}
	}
	for _, g := range gone {
		if err := l.persist.DeleteLiveProject(ctx, g.userID, g.id); err != nil {
			log.Printf("live: 刪除專案失敗: id=%s err=%v", g.id, err)
			if livePersistGone(err) {
				continue
			}
			g.tries++
			if final || g.tries < liveFlushRetries {
				l.pendMu.Lock()
				l.pend.gone = append(l.pend.gone, g)
				l.pendMu.Unlock()
				failed = true
			}
		}
	}
	if failed && !final {
		l.pendMu.Lock()
		if l.pend.timer == nil && !l.pend.stopped {
			l.pend.timer = time.AfterFunc(5*time.Second, l.flushTimer)
		}
		l.pendMu.Unlock()
	}
}

// pendingCount 回還沒寫進資料庫的筆數(專案、刪除)。
func (l *liveScripts) pendingCount() int {
	l.pendMu.Lock()
	defer l.pendMu.Unlock()
	return len(l.pend.dirty) + len(l.pend.gone)
}

// FlushLive 立刻把還沒寫的改動寫進資料庫(關機前呼叫)。失敗的批次再寫一次,還是失敗就記 log(說明丟了幾筆)。
func (s *Server) FlushLive() {
	if s.live == nil || s.live.persist == nil {
		return
	}
	l := s.live
	l.flush(true)
	if n := l.pendingCount(); n > 0 {
		log.Printf("live: 關機寫入有 %d 筆失敗,再試一次", n)
		l.flush(true)
		if n := l.pendingCount(); n > 0 {
			log.Printf("live: 關機時仍有 %d 筆專案/刪除沒寫進資料庫,會遺失", n)
		}
	}
}

// 閒置回收:資料庫才是正本,記憶體只是工作副本。一位使用者的專案庫同時符合下列條件就從記憶體釋放,下次用到時從資料庫重讀:
// 有資料庫、讀取沒失敗過(volatile 的只有記憶體一份)、沒有任何頁面連著、沒有等授權或等截圖的請求、
// 沒有待寫回的專案或刪除(也不在寫回進行中)、閒置超過 liveIdleEvict。
var (
	liveIdleEvict  = 15 * time.Minute
	liveSweepEvery = time.Minute
)

// startSweeper 啟動閒置回收的背景掃描(有資料庫才有意義);stop 會停掉它。
func (l *liveScripts) startSweeper() {
	if l.persist == nil || l.sweepStop != nil {
		return
	}
	stopCh := make(chan struct{})
	l.sweepStop = stopCh
	go func() {
		t := time.NewTicker(liveSweepEvery)
		defer t.Stop()
		for {
			select {
			case <-stopCh:
				return
			case <-t.C:
				l.sweep(time.Now())
			}
		}
	}()
}

// sweep 回收閒置的使用者專案庫,回傳回收了幾位。同一時間不和寫回並行(拿 flushMu),
// 免得釋放後馬上重讀,讀到寫回還沒完成的舊版本。
func (l *liveScripts) sweep(now time.Time) int {
	if l.persist == nil || !l.flushMu.TryLock() {
		return 0
	}
	defer l.flushMu.Unlock()
	l.mu.Lock()
	ids := make([]string, 0, len(l.users))
	for id := range l.users {
		ids = append(ids, id)
	}
	l.mu.Unlock()
	n := 0
	for _, id := range ids {
		if l.evictIdle(id, now) {
			n++
		}
	}
	return n
}

// evictIdle 釋放一位使用者的專案庫(符合上面的條件才做),回傳有沒有釋放。
func (l *liveScripts) evictIdle(userID string, now time.Time) bool {
	u := l.userOf(userID)
	u.mu.Lock() // 不用 lockUser:它會把 lastUsed 更新成現在,掃描本身不算「使用」
	defer u.mu.Unlock()
	lib := u.lib
	if lib == nil || lib.volatile || len(u.conns) > 0 || u.idle != nil || len(u.pending) > 0 {
		return false
	}
	if now.Sub(u.lastUsed) < liveIdleEvict {
		return false
	}
	for _, d := range lib.items {
		if len(d.subs) > 0 || len(d.captures) > 0 || d.styleWake != nil {
			return false
		}
	}
	l.pendMu.Lock()
	busy := false
	for _, d := range lib.items {
		if _, dirty := l.pend.dirty[d]; dirty {
			busy = true
		}
	}
	for _, g := range l.pend.gone {
		if g.userID == userID {
			busy = true
		}
	}
	l.pendMu.Unlock()
	if busy {
		return false
	}
	u.lib = nil
	u.authed = map[string]struct{}{}
	return true
}

// stop 停止背景寫回:先把待寫的改動寫完,之後不再排任何計時器(含失敗重試)。可重複呼叫;
// 要在資料庫關閉之前呼叫。stop 之後的改動只留在記憶體。
func (l *liveScripts) stop() {
	if l == nil || l.persist == nil {
		return
	}
	if l.sweepStop != nil {
		close(l.sweepStop)
		l.sweepStop = nil
	}
	l.pendMu.Lock()
	if l.pend.timer != nil {
		l.pend.timer.Stop()
		l.pend.timer = nil
	}
	l.pendMu.Unlock()
	l.flush(false) // 等進行中的寫回(flushMu)結束,再把剩下的寫完;此時還沒 stopped,失敗的重試會排計時器,所以下面再收一次
	l.pendMu.Lock()
	l.pend.stopped = true
	if l.pend.timer != nil {
		l.pend.timer.Stop()
		l.pend.timer = nil
	}
	l.pendMu.Unlock()
	l.flush(true) // 收尾:stopped 之後的 flush 不會再排重試
}

// StopLive 停止即時腳本的背景寫回(先寫完待寫的),關閉資料庫之前呼叫。
func (s *Server) StopLive() {
	if s.live != nil {
		s.live.stop()
	}
}
