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
// 寫回規則:腳本、素材、設定檔、風格選擇改了 → 合併 liveFlushDelay 後寫;建立、改名、刪除、切換 → 馬上寫(背景)。
// 寫入失敗最多重試 liveFlushRetries 次,仍失敗就記 log 放棄(記憶體仍是最新的,下一次改動會再寫)。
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
	SetLiveCurrent(ctx context.Context, userID, id string) error
}

// liveGone 是等著從資料庫刪掉的專案。
type liveGone struct{ userID, id string }

// livePending 是還沒寫進資料庫的改動;一律在持有 pendMu 時讀寫(pendMu 是最內層的鎖,持有時不能再拿使用者鎖)。
type livePending struct {
	dirty map[*liveDoc]int // 專案 → 已失敗次數
	gone  []liveGone
	cur   map[string]string // 使用者 → 目前專案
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

// markCurrent 記下這位使用者目前開著的專案。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) markCurrent(lib *liveLib, id string) {
	if l.persist == nil || lib == nil {
		return
	}
	if lib.volatile {
		lib.touched = true
		return
	}
	l.pendMu.Lock()
	defer l.pendMu.Unlock()
	l.pend.cur[lib.userID] = id
	l.schedule(true)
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
	l.pend.gone = append(l.pend.gone, liveGone{d.lib.userID, d.id})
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
		l.pend.timer = time.AfterFunc(0, l.flush)
		return
	}
	if l.pend.timer == nil {
		l.pend.timer = time.AfterFunc(liveFlushDelay, l.flush)
	}
}

// toStore 把專案轉成資料庫格式。呼叫時要持有這位使用者的鎖。
func (d *liveDoc) toStore(position int) store.LiveProject {
	script, _ := json.Marshal(d.script)
	settings, _ := json.Marshal(d.projectSnapshot())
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

// fromStore 把資料庫的專案轉回記憶體格式(JSON 壞掉的欄位退回預設值)。
func fromStore(lib *liveLib, p store.LiveProject) *liveDoc {
	d := &liveDoc{id: p.ID, name: p.Name, createdAt: p.CreatedAt, updatedAt: p.UpdatedAt, lib: lib, subs: map[*liveSub]struct{}{},
		version: p.Version, projectVersion: p.SettingsVersion}
	if err := json.Unmarshal([]byte(p.Script), &d.script); err != nil || d.script == nil {
		d.script = emptyLiveScript()
	}
	if err := json.Unmarshal([]byte(p.Settings), &d.project); err != nil || len(d.project) == 0 {
		d.project = nil
	}
	if p.StyleChoice != "" {
		var c liveStyleChoice
		if json.Unmarshal([]byte(p.StyleChoice), &c) == nil {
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

// loadUser 第一次用到(或讀取失敗後的重試)時從資料庫讀一位使用者的專案庫並設成目前狀態;沒有任何專案就建預設專案並寫回。
// 呼叫時要持有這位使用者的鎖(u.mu):讀資料庫期間只擋同一位使用者自己的請求,不影響別人。
func (l *liveScripts) loadUser(userID string, u *liveUser) *liveDoc {
	old := u.cur
	timeout := liveDBTimeout
	if old != nil {
		timeout = liveRetryTimeout
	}
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	items, current, err := l.persist.LoadLiveProjects(ctx, userID)
	if err != nil && old != nil {
		// 重試還是失敗:維持現在的記憶體專案庫,晚點再試
		log.Printf("live: 重新讀取專案仍失敗: user=%s err=%v", userID, err)
		u.lib.failedAt = time.Now()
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
	if len(lib.order) == 0 {
		d := lib.add(liveDefaultDocName, false)
		lib.current = d.id
		u.cur = d
		d.markDirty(true)
		l.markCurrent(lib, d.id)
	} else {
		lib.current = current
		if lib.items[lib.current] == nil {
			lib.current = lib.order[0]
		}
		u.cur = lib.items[lib.current]
	}
	lib.touched = false // 上面建預設專案時的標記不算使用者改過
	if old != nil {
		// 重試成功:開著的頁面(SSE)從暫時的專案搬到資料庫的專案,並推新版本給它們
		for sub := range old.subs {
			sub.owner = u.cur
			u.cur.subs[sub] = struct{}{}
		}
		old.subs = map[*liveSub]struct{}{}
		u.cur.pushScript(u.cur.snapshot(true))
	}
	return u.cur
}

// flush 把累積的改動寫進資料庫;同一時間只跑一個。
// 先在 pendMu 下取走待寫清單,再逐一專案鎖住它的使用者做快照,最後在不持任何鎖的情況下寫資料庫。
func (l *liveScripts) flush() {
	l.flushMu.Lock()
	defer l.flushMu.Unlock()
	l.pendMu.Lock()
	l.pend.timer = nil
	retries := l.pend.dirty
	l.pend.dirty = map[*liveDoc]int{}
	gone := l.pend.gone
	l.pend.gone = nil
	cur := l.pend.cur
	l.pend.cur = map[string]string{}
	l.pendMu.Unlock()

	type job struct {
		d *liveDoc
		p store.LiveProject
	}
	var jobs []job
	for d := range retries {
		unlock := l.lockUser(d.lib.userID)
		if d.lib.items[d.id] == d { // 這段時間被刪掉的專案不用存(刪除另外記在 gone)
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
			if n < liveFlushRetries {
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
		}
	}
	for u, id := range cur {
		if err := l.persist.SetLiveCurrent(ctx, u, id); err != nil {
			log.Printf("live: 記錄目前專案失敗: user=%s err=%v", u, err)
		}
	}
	if failed {
		l.pendMu.Lock()
		if l.pend.timer == nil && !l.pend.stopped {
			l.pend.timer = time.AfterFunc(5*time.Second, l.flush)
		}
		l.pendMu.Unlock()
	}
}

// Flush 立刻把還沒寫的改動寫進資料庫(關機前呼叫)。
func (s *Server) FlushLive() {
	if s.live != nil && s.live.persist != nil {
		s.live.flush()
	}
}

// stop 停止背景寫回:先把待寫的改動寫完,之後不再排任何計時器(含失敗重試)。可重複呼叫;
// 要在資料庫關閉之前呼叫。stop 之後的改動只留在記憶體。
func (l *liveScripts) stop() {
	if l == nil || l.persist == nil {
		return
	}
	l.pendMu.Lock()
	if l.pend.timer != nil {
		l.pend.timer.Stop()
		l.pend.timer = nil
	}
	l.pendMu.Unlock()
	l.flush() // 等進行中的寫回(flushMu)結束,再把剩下的寫完;此時還沒 stopped,失敗的重試會排計時器,所以下面再收一次
	l.pendMu.Lock()
	l.pend.stopped = true
	if l.pend.timer != nil {
		l.pend.timer.Stop()
		l.pend.timer = nil
	}
	l.pendMu.Unlock()
	l.flush() // 收尾:stopped 之後的 flush 不會再排重試
}

// StopLive 停止即時腳本的背景寫回(先寫完待寫的),關閉資料庫之前呼叫。
func (s *Server) StopLive() {
	if s.live != nil {
		s.live.stop()
	}
}
