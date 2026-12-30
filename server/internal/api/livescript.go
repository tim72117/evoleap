package api

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/tim72117/evoleap/internal/scriptcheck"
	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本:管理員在 AI 工具裡透過 MCP(evoleap mcp)改一份「臨時腳本」,研發基地的 /base/live-script 訂閱它,
// 每次修改都即時推到頁面、舞台照新腳本演出;頁面把載入的結果(成功的長度,或錯在哪一步)回報回來,AI 讀腳本時一起看得到。
//
// 綁帳號:每位管理員一份,AI 工具用哪個帳號登入就改哪一份;而且那個帳號要正切在 /base/live-script(有 SSE 連著,
// 分頁藏起來時頁面會斷線),讀和改才收,否則回 409 page_not_open。
//
// 專案以記憶體為工作副本,改動合併後寫回資料庫(見 livepersist.go),重啟後從資料庫讀回;報告、時間表、截圖請求、訂閱者不入庫。
// 正式環境 Cloud Run 可能有好幾台執行個體、各有各的記憶體副本(目前沒有跨實例的版本比對),MCP 和頁面連到不同台時會互相看不到。
// 存成正式的腳本檔要另外用 evoleap script push。
//
//   GET    /api/live-script               目前的腳本、版本、素材(assets 全文)與頁面回報的載入結果(不含時間表)
//   PUT    /api/live-script               整份取代 {"script": {...}}
//
// 修改類的回應(PUT/POST/PATCH/DELETE)只回 assetNames(素材名稱清單),不回素材全文;
// 時間表只由 GET /api/live-script/timeline 回傳。
// 錯誤狀態碼:請求或腳本不合規則 400、找不到互動點或場景 404、場景 hash 不符 409、頁面沒開 409、
// 頁面忙不過來(控制或截圖佇列滿了)503、頁面回報截圖失敗 502、等不到截圖 504。
//   POST   /api/live-script/steps         插入一步 {"step": {...}, "at": 第幾個位置(0 起算,省略就加在最後)}
//   PATCH  /api/live-script/steps/{n}     改第 n 步(1 起算)的欄位 {"set": {...}};值是 null 的欄位刪掉
//   DELETE /api/live-script/steps/{n}     刪第 n 步(1 起算)
//   PUT    /api/live-script/assets/{name} 新增或取代網頁素材 {"title","html","css","js"};DELETE 刪掉
//   GET    /api/live-script/events        SSE:連上時先送目前版本,之後每次修改送一次(event: script)
//   POST   /api/live-script/steps/{n}/move       把第 n 步移到第 to 步的位置 {"to": m}(1 起算)
//   POST   /api/live-script/steps/{n}/duplicate  複製第 n 步,放在原步驟後面
//   POST   /api/live-script/report        頁面回報載入結果 {"version": n, "error": "…" 或 null, "duration": 毫秒, "timeline": {…}}
//                                          (204;時間表超量被截斷時回 200 {"truncated": true})
//   GET    /api/live-script/timeline      最近一次回報的時間表(版本、duration、timeline;過期、沒有 timeline 或載入失敗時 stale=true,
//                                          這一版載入失敗時 failed=true 並帶 error)
//   POST   /api/live-script/control       請頁面控制播放 {"op": "seek|play|pause|select|styles", "at": 毫秒?, "step": 索引(0 起算)?, "ids": 風格代碼?}
//                                          (styles = 開啟風格選擇畫面,ids 省略就顯示全部風格;不需要腳本有步驟)
//   POST   /api/live-script/style-choice  頁面回報使用者挑的風格 {"id","name"?,"guide"?,"palette"?}(204;存進專案,同時寫進專案檔 project.style)
//   GET    /api/live-script/style-choice  MCP 讀選擇 ?wait=秒(0~60,預設 0):{"choice": {id,name,guide,at} 或 null};沒選擇就等到有或逾時
//   GET    /api/live-projects             專案(一支影片)清單 {"items":[{id,name,steps,version,createdAt,updatedAt,styleName}]};
//                                          POST 建立(不切換)回 {"id","items"};GET /{id} 唯讀取得腳本與素材;PATCH /{id} 改名 {"name"};DELETE /{id} 刪除(見 livedocs.go)。
//                                          其他即時腳本端點都要帶 ?project=<id>(沒有「目前專案」);每個 snapshot 帶 docId、docName、docs
//   GET    /api/live-project              專案檔(製作設定:風格、對象、品牌、備註;不屬於腳本,存在專案裡)→ {"version","project"};不需要頁面開著
//   PUT    /api/live-project              整份取代 {"project": {...}};PATCH 淺合併頂層欄位 {"set": {...}}(null 刪除)。成功會推一則 event: script(腳本版本不變,projectVersion 更新)
//   POST   /api/live-script/capture       截圖 {"at": 毫秒?, "scope": "svg|stage|actor:<代號>"?}

const (
	liveScriptMaxBytes = 512 << 10
	// 頁面回報含時間表(最多 2000 步 × 每步最多數百字),上限放寬
	liveReportMaxBytes = 4 << 20
)

// liveDoc 是一位管理員的臨時腳本。
type liveDoc struct {
	version int
	script  map[string]any
	assets  map[string]liveAsset
	report  *liveReport
	// timeline 是 report 那一版頁面算出來的時間表(編輯器頁才有),只由 GET /api/live-script/timeline 回傳
	timeline *liveTimeline
	// timelineTruncated 代表 timeline 回報時超量被截斷過
	timelineTruncated bool
	subs              map[*liveSub]struct{}
	// 多專案:id、名稱、時間與所屬的專案庫(見 livedocs.go)
	id        string
	name      string
	createdAt time.Time
	updatedAt time.Time
	lib       *liveLib
	// captures 是等著頁面回傳的截圖請求(id → 結果)
	captures map[string]chan liveCaptureResult
	// styleChoice 是使用者在風格選擇畫面挑的風格(存進專案資料庫);styleWake 在有新選擇時關閉並換新(喚醒等待的 GET)
	styleChoice *liveStyleChoice
	styleWake   chan struct{}
	// project 是專案檔(製作設定,不屬於腳本;存進專案資料庫),projectVersion 每次改它加 1
	project        map[string]any
	projectVersion int
	// corrupt 代表資料庫裡這個專案的 JSON 欄位讀不懂(fromStore):只放記憶體、不寫回,保留資料庫原資料
	corrupt bool
	// source 是這個專案從哪份課程腳本載入(見 livedraft.go);沒有就是 nil。存在專案設定檔旁(settings 的 _source 欄位)
	source *liveSource
}

// liveSub 是一個連著的頁面(SSE)。腳本更新與控制/截圖走不同的通道:
// scripts 只留最新一版(滿了就把舊的抽掉再放新的),events 是控制與截圖的佇列(滿了就回錯誤,不默默丟掉)。
type liveSub struct {
	// id 是這條連線的代號(auth_request 事件帶給這條連線,頁面回答授權時帶回來);owner 是這條連線顯示的專案
	// (nil = 頁面在「選擇專案」畫面,沒顯示任何專案;專案被刪掉也會變 nil),只在持有這位使用者的鎖時讀寫
	id      string
	owner   *liveDoc
	scripts chan liveSnapshot
	events  chan liveSnapshot
	// notes 是 docs(專案清單更新)與 auth_request 事件
	notes chan liveNote
}

// liveNote 是 SSE 上 script 以外的事件:docs(專案清單,選擇專案畫面用)與 auth_request。
type liveNote struct {
	Event string
	Data  any
}

// liveAuthReq 是一個等頁面回答的寫入授權請求(同一專案共用一個)。呼叫端等 done 關閉,再讀 allowed、reason。
type liveAuthReq struct {
	id      string
	project string
	done    chan struct{}
	allowed bool
	// reason 是沒放行的原因代碼:page_not_open(等的時候頁面全關了)或空(拒絕、逾時)
	reason string
}

// liveEventQueue 是每個頁面控制/截圖佇列的長度。
const liveEventQueue = 8

// liveReport 是頁面載入某一版的結果(推播、GET 與修改的回應都帶;時間表另存在 liveDoc.timeline)。
type liveReport struct {
	Version int    `json:"version"`
	Error   string `json:"error,omitempty"`
	// Duration 是舞台的長度(毫秒,舞台算出來可能有小數)
	Duration float64   `json:"duration,omitempty"`
	At       time.Time `json:"at"`
}

// liveReportBody 是 POST /api/live-script/report 的內容:比 liveReport 多了時間表。
type liveReportBody struct {
	Version  int     `json:"version"`
	Error    string  `json:"error"`
	Duration float64 `json:"duration"`
	// Timeline 是頁面算出來的時間表(編輯器頁才有;舊的 /base/live-script 頁不會回報)
	Timeline *liveTimeline `json:"timeline"`
}

// 時間表各欄位的上限:超過就截斷,不報錯
const (
	liveTimelineMaxBlocks = 2000
	liveTimelineMaxTexts  = 500
	liveTimelineMaxRunes  = 200
)

// liveTimeline 是頁面回報的時間表。
type liveTimeline struct {
	Blocks     []liveTLBlock `json:"blocks"`
	Narrations []liveTLNarr  `json:"narrations"`
	Chapters   []liveTLChap  `json:"chapters"`
}

type liveTLBlock struct {
	Index int     `json:"index"` // 步驟索引(0 起算)
	Kind  string  `json:"kind"`
	Actor string  `json:"actor"`
	Start float64 `json:"start"` // 毫秒
	Dur   float64 `json:"dur"`   // 毫秒
	Label string  `json:"label"`
}

type liveTLNarr struct {
	Start float64 `json:"start"`
	Text  string  `json:"text"`
}

type liveTLChap struct {
	At    float64 `json:"at"`
	Label string  `json:"label"`
}

// truncRunes 把字串截成最多 n 個字(以字元計)。
func truncRunes(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

// clamp 截斷超量的項目與過長的文字(就地修改);有截斷任何東西就回傳 true。
func (t *liveTimeline) clamp() bool {
	cut := false
	if len(t.Blocks) > liveTimelineMaxBlocks {
		t.Blocks = t.Blocks[:liveTimelineMaxBlocks]
		cut = true
	}
	if len(t.Narrations) > liveTimelineMaxTexts {
		t.Narrations = t.Narrations[:liveTimelineMaxTexts]
		cut = true
	}
	if len(t.Chapters) > liveTimelineMaxTexts {
		t.Chapters = t.Chapters[:liveTimelineMaxTexts]
		cut = true
	}
	trunc := func(s *string) {
		if v := truncRunes(*s, liveTimelineMaxRunes); v != *s {
			*s = v
			cut = true
		}
	}
	for i := range t.Blocks {
		b := &t.Blocks[i]
		trunc(&b.Kind)
		trunc(&b.Actor)
		trunc(&b.Label)
	}
	for i := range t.Narrations {
		trunc(&t.Narrations[i].Text)
	}
	for i := range t.Chapters {
		trunc(&t.Chapters[i].Label)
	}
	return cut
}

// liveSnapshot 是 GET、推播與修改回應的內容。
type liveSnapshot struct {
	Version int            `json:"version"`
	Script  map[string]any `json:"script"`
	// Assets 是 AI 新增的網頁素材(名稱 → 內容),頁面載入前註冊成 browser 演員可用的網頁版本;隨專案存進資料庫。
	// 只有 GET /api/live-script 與腳本推播(event: script 的版本更新)帶全文;修改的回應、控制與截圖推播省略
	Assets *map[string]liveAsset `json:"assets,omitempty"`
	// AssetNames 是素材名稱(排序過),每種回應都帶
	AssetNames []string `json:"assetNames"`
	// Capture 不是腳本內容:有值時代表 MCP 要頁面截一張圖(不改版本、不重新載入),頁面截完用 POST /api/live-script/capture/{id} 回傳
	Capture *liveCaptureReq `json:"capture,omitempty"`
	// Control 也不是腳本內容:有值時代表 MCP 要頁面做播放控制(跳轉、播放、暫停、選步驟),頁面只執行,不改版本
	Control *liveControl `json:"control,omitempty"`
	// Check 是這次寫入的腳本檢查結果(只有寫入的回應帶;見 livecheck.go)
	Check *liveCheck `json:"check,omitempty"`
	// Report 是頁面回報的載入結果;沒有頁面在看、或還沒回報這一版時是 null(或是舊版的結果)
	Report *liveReport `json:"report"`
	// Project 是專案檔(製作設定,見 liveproject.go),沒內容時是 {};ProjectVersion 是它自己的版本,和腳本版本無關
	Project        map[string]any `json:"project"`
	ProjectVersion int            `json:"projectVersion"`
	// DocID、DocName 是這條連線顯示的專案(一支影片),Docs 是這位使用者所有專案(依建立順序);前端靠它們判斷切換
	DocID   string       `json:"docId"`
	DocName string       `json:"docName"`
	Docs    []liveDocRef `json:"docs"`
}

// liveUser 是一位使用者的全部即時腳本狀態,有自己的鎖:不同使用者的請求互不等待。
// mu 保護這位使用者的 lib、cur,以及他所有專案(liveDoc)、訂閱(liveSub)的內容。
type liveUser struct {
	mu sync.Mutex
	// lib 是這位使用者全部的專案(見 livedocs.go),第一次存取時建立;沒有「目前開啟的專案」,每個請求都帶專案 id
	lib *liveLib
	// conns 是這位使用者所有連著的頁面(SSE);顯示專案的連線同時掛在該專案的 subs
	conns map[*liveSub]struct{}
	// lastUsed 是最後一次被使用的時間(lockUser 更新),閒置回收用(livepersist.go sweep)
	lastUsed time.Time
	// restricted 為 true = 非管理員:目前只開放 svg 演員、不能建立網頁素材(html)。每個即時腳本請求進來時依身分更新(requireLiveUser)
	restricted bool
	// pending 是等頁面回答的寫入授權請求(專案 id → 請求)
	pending map[string]*liveAuthReq
	// authed 是已授權 AI 寫入的專案 id:這位使用者的頁面全關(超過 liveReconnectGrace 沒有任何連線)才清掉;
	// 換顯示的專案、分頁隱藏都會斷線重連,不能因此失效
	authed map[string]struct{}
	// idle 是最後一條連線斷開後的寬限計時器(寬限內有新連線就取消)
	idle *time.Timer
}

// resolvedLocked 通知所有頁面這個授權請求已經結束(回答、逾時、專案被刪、頁面關閉),頁面收回提示。呼叫時要持有這位使用者的鎖。
func (u *liveUser) resolvedLocked(req *liveAuthReq) {
	for sub := range u.conns {
		sub.pushNote(liveNote{Event: "auth_resolved", Data: map[string]any{"requestId": req.id, "project": req.project}})
	}
}

// liveReconnectGrace 是最後一條連線斷開後,等頁面重連的寬限時間(測試會改成 0:斷線立刻視為頁面關閉)。
var liveReconnectGrace = 8 * time.Second

// pageClosedLocked 頁面確定全關了:等著授權的請求結束(page_not_open)、已授權的專案全部失效。呼叫時要持有這位使用者的鎖。
func (u *liveUser) pageClosedLocked() {
	for pid, req := range u.pending {
		req.reason = "page_not_open"
		close(req.done)
		delete(u.pending, pid)
		u.resolvedLocked(req)
	}
	u.authed = map[string]struct{}{}
}

// 鎖的規則(順序只能由上往下拿,不能反過來):
//  1. liveUser.mu(lockUser):處理一位使用者的請求時整段持有;同時只持有一位使用者的鎖,不跨使用者
//  2. liveScripts.mu:只保護 users 這張表,查表或新增項目時短暫持有,裡面不做任何慢事
//  3. pendMu:只保護 pend(還沒寫回的改動),持有時不能再拿 1、2
//
// flushMu 讓寫回一次只跑一個,只在 flush 最外層拿;載入資料庫(loadUser)只擋同一位使用者。
type liveScripts struct {
	mu    sync.Mutex
	users map[string]*liveUser
	// persist 是資料庫(nil 就只放記憶體);pend 是還沒寫回的改動(pendMu 保護)、flushMu 讓寫回一次只跑一個(見 livepersist.go)
	persist liveStore
	// sets 給寫入前的腳本檢查查場景組(用這位使用者看得到的);nil = 沒有資料庫,只認得內建
	sets    func(userID string) scriptcheck.SetResolver
	pendMu  sync.Mutex
	pend    livePending
	flushMu sync.Mutex
	// sweepStop 關閉時停止閒置回收的背景掃描(startSweeper 建立,stop 關閉)
	sweepStop chan struct{}
}

func newLiveScripts() *liveScripts {
	return &liveScripts{users: map[string]*liveUser{},
		pend: livePending{dirty: map[*liveDoc]int{}}}
}

// userOf 回這位使用者的狀態(沒有就建一個空的);只短暫持有 l.mu。
func (l *liveScripts) userOf(userID string) *liveUser {
	l.mu.Lock()
	defer l.mu.Unlock()
	u := l.users[userID]
	if u == nil {
		u = &liveUser{conns: map[*liveSub]struct{}{}, pending: map[string]*liveAuthReq{}, authed: map[string]struct{}{}}
		l.users[userID] = u
	}
	return u
}

// lockUser 鎖住這位使用者,回傳解鎖函式:`defer l.lockUser(userID)()`。
func (l *liveScripts) lockUser(userID string) func() {
	u := l.userOf(userID)
	u.mu.Lock()
	u.lastUsed = time.Now()
	return u.mu.Unlock
}

// emptyLiveScript 是一開始的腳本:舞台需要至少一位演員,這裡放一個空白的瀏覽器,步驟是空的。
func emptyLiveScript() map[string]any {
	return map[string]any{
		"title": "即時腳本",
		"cast":  map[string]any{"s": map[string]any{"actor": "svg", "place": "full", "props": map[string]any{"viewBox": []any{0, 0, 1600, 900}, "background": "#fff7e6"}}},
		"steps": []any{},
	}
}

// libOf 回這位使用者的專案庫;第一次存取時建立(有資料庫就先讀資料庫),不會補任何預設專案(專案庫可以是空的)。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) libOf(userID string) *liveLib {
	u := l.userOf(userID)
	if l.persist != nil && u.lib != nil && u.lib.volatile && !u.lib.touched && time.Since(u.lib.failedAt) > liveRetryAfter {
		return l.loadUser(userID, u) // 之前讀取失敗又還沒人改過:再試著讀一次
	}
	if u.lib == nil {
		if l.persist != nil {
			return l.loadUser(userID, u)
		}
		u.lib = &liveLib{items: map[string]*liveDoc{}, l: l, userID: userID}
	}
	return u.lib
}

// docOf 用專案 id 找這位使用者的專案:id 空白 400 project_required,找不到(或不是他的)404 project_not_found。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) docOf(userID, pid string) (*liveDoc, error) {
	if pid == "" {
		return nil, liveFail(http.StatusBadRequest, "project_required", "要帶 project(專案 id):先用 live_list_projects 或 GET /api/live-projects 取得 id")
	}
	d := l.libOf(userID).items[pid]
	if d == nil {
		return nil, docNotFound(pid)
	}
	return d, nil
}

// snapshot 是目前的版本;withAssets 為 true 時帶素材全文(GET 與腳本推播),否則只帶名稱。
func (d *liveDoc) snapshot(withAssets bool) liveSnapshot {
	names := make([]string, 0, len(d.assets))
	for k := range d.assets {
		names = append(names, k)
	}
	sort.Strings(names)
	snap := liveSnapshot{Version: d.version, Script: cloneJSON(d.script), AssetNames: names, Report: d.report, Project: d.projectSnapshot(), ProjectVersion: d.projectVersion, DocID: d.id, DocName: d.name, Docs: d.lib.refs()}
	if withAssets {
		assets := make(map[string]liveAsset, len(d.assets))
		for k, v := range d.assets {
			assets[k] = v
		}
		snap.Assets = &assets
	}
	return snap
}

// pushScript 把新版本推給每個頁面:通道只留最新一版,滿了就先抽掉舊的再放(不會丟掉最新的)。呼叫時要持有這位使用者的鎖(lockUser)。
func (d *liveDoc) pushScript(snap liveSnapshot) {
	for sub := range d.subs {
		for {
			select {
			case sub.scripts <- snap:
			default:
				select {
				case <-sub.scripts: // 頁面還沒收的舊版本:丟掉,換成最新的
				default:
				}
				continue
			}
			break
		}
	}
}

// pushEvent 把控制或截圖請求排進每個頁面的佇列;沒有任何頁面收得下(佇列都滿了或沒有頁面)就回 503。呼叫時要持有這位使用者的鎖(lockUser)。
func (d *liveDoc) pushEvent(snap liveSnapshot) error {
	sent := 0
	for sub := range d.subs {
		select {
		case sub.events <- snap:
			sent++
		default:
		}
	}
	if sent == 0 {
		if len(d.subs) == 0 {
			return liveFail(http.StatusConflict, "project_not_displayed", "編輯器沒有顯示這個專案:請使用者在影片編輯器打開這個專案")
		}
		return liveFail(http.StatusServiceUnavailable, "page_busy", "頁面來不及處理(控制與截圖的佇列滿了),稍後再試")
	}
	return nil
}

// update 在鎖裡改腳本(不跑腳本檢查,給內部與測試用;寫入路徑用 updateChecked);改成功就加版本並推給訂閱的頁面。回傳的快照只帶素材名稱。
func (l *liveScripts) update(userID, pid string, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, pid, false, false, false, change)
}

// updateChecked 同 update,但寫入前用腳本檢查器檢查(見 livecheck.go):有新增 error 就拒絕(不加版本、不推送);
// skip 為 true 略過檢查。回傳的快照帶 Check。
func (l *liveScripts) updateChecked(userID, pid string, skip bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, pid, true, skip, false, change)
}

// updateNative 同 updateChecked,但 change 直接拿原始腳本(章節格式不展開),給章節與場景的結構操作用。
func (l *liveScripts) updateNative(userID, pid string, skip bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, pid, true, skip, true, change)
}

func (l *liveScripts) doUpdate(userID, pid string, check, skip, native bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return liveSnapshot{}, err
	}
	var next map[string]any
	if native {
		next, err = change(cloneJSON(d.script))
	} else {
		next, err = editAsSteps(cloneJSON(d.script), change)
	}
	if err != nil {
		return liveSnapshot{}, err
	}
	if err := checkLiveScript(next); err != nil {
		return liveSnapshot{}, err
	}
	if l.userOf(userID).restricted {
		if err := checkMemberCast(next); err != nil {
			return liveSnapshot{}, err
		}
	}
	var rep *liveCheck
	if check {
		if skip {
			rep = &liveCheck{Errors: []checkIssue{}, Warnings: []checkIssue{}, Skipped: true, Note: checkSkippedNote}
		} else {
			var sets scriptcheck.SetResolver
			if l.sets != nil {
				sets = l.sets(userID)
			}
			rep = evalCheck(d.script, next, sets)
			if len(rep.Errors) > 0 {
				return liveSnapshot{}, checkError(rep)
			}
		}
	}
	d.script = next
	d.version++
	d.updatedAt = time.Now()
	d.markDirty(false)
	d.pushScript(d.snapshot(true))
	snap := d.snapshot(false)
	snap.Check = rep
	return snap, nil
}

// liveAsset 是一個網頁素材(browser 演員的 site 版本):title、HTML 內容(不是整份文件)、CSS、JS。
type liveAsset struct {
	Title string `json:"title"`
	HTML  string `json:"html"`
	CSS   string `json:"css"`
	JS    string `json:"js"`
}

const (
	liveAssetMaxBytes = 128 << 10
	liveAssetMaxCount = 20
)

var liveAssetName = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,39}$`)

// setAsset 新增或取代一個素材(a 是 nil 就刪掉);成功就加版本並推給頁面。
func (l *liveScripts) setAsset(userID, pid, name string, a *liveAsset) (liveSnapshot, error) {
	if !liveAssetName.MatchString(name) {
		return liveSnapshot{}, badLive("素材名稱只能用小寫英數與連字號(最長 40 字),例如 my-page")
	}
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return liveSnapshot{}, err
	}
	if a != nil && l.userOf(userID).restricted {
		return liveSnapshot{}, liveFail(http.StatusForbidden, "html_admin_only", "網頁素材(html)目前只有管理員可以建立;一般會員目前只開放 svg 演員")
	}
	if a != nil {
		if a.HTML == "" {
			return liveSnapshot{}, badLive("素材要有 html(頁面內容,不是整份 HTML 文件)")
		}
		if a.JS != "" {
			return liveSnapshot{}, badLive("素材不接受 js(會在使用者瀏覽器的同源頁面執行):動態效果用 css 動畫,或改用 svg 演員")
		}
		if len(a.HTML)+len(a.CSS)+len(a.JS) > liveAssetMaxBytes {
			return liveSnapshot{}, badLive("素材太大(html+css+js 上限 %d KB)", liveAssetMaxBytes>>10)
		}
		if _, ok := d.assets[name]; !ok && len(d.assets) >= liveAssetMaxCount {
			return liveSnapshot{}, badLive("素材最多 %d 個", liveAssetMaxCount)
		}
		if d.assets == nil {
			d.assets = map[string]liveAsset{}
		}
		d.assets[name] = *a
	} else {
		delete(d.assets, name)
	}
	d.version++
	d.updatedAt = time.Now()
	d.markDirty(false)
	d.pushScript(d.snapshot(true))
	return d.snapshot(false), nil
}

// liveCaptureReq 是 MCP 要的截圖:At 是影片時間(毫秒,省略就是目前播放的位置)。
type liveCaptureReq struct {
	ID string   `json:"id"`
	At *float64 `json:"at,omitempty"`
	// Scope 是截圖範圍:省略或 "svg" 只截 svg 演員、"stage" 整個舞台、"actor:<代號>" 只截那位演員(後端只透傳)
	Scope string `json:"scope,omitempty"`
	// Scenery 是 scope = "scenery" 時要畫的場景組(MCP 的 scenery_preview);At 這時是動畫時間
	Scenery *liveSceneryPreview `json:"scenery,omitempty"`
}

// liveSceneryPreview 是場景組預覽要畫什麼。
type liveSceneryPreview struct {
	Ref     string   `json:"ref"`
	Moods   []string `json:"moods,omitempty"`
	Aspects []string `json:"aspects,omitempty"`
}

func (p liveSceneryPreview) check() error {
	if !scenerySetRef.MatchString(p.Ref) {
		return badLive("scenery.ref 要寫 id@版本")
	}
	if len(p.Moods) > 6 {
		return badLive("moods 最多 6 個")
	}
	for _, m := range p.Moods {
		if len(m) == 0 || len(m) > 32 {
			return badLive("moods 要是色調名稱")
		}
	}
	if len(p.Aspects) > 2 || slices.ContainsFunc(p.Aspects, func(a string) bool { return a != "landscape" && a != "portrait" }) {
		return badLive("aspects 只能是 landscape、portrait")
	}
	return nil
}

// liveScope 是截圖範圍的白名單格式。
var liveScope = regexp.MustCompile(`^(svg|stage|actor:[A-Za-z0-9_-]{1,40})$`)

// liveControl 是 MCP 要頁面做的播放控制:At 是毫秒(seek 用),Step 是步驟索引(0 起算,select 用)。
type liveControl struct {
	ID   string   `json:"id"`
	Op   string   `json:"op"`
	At   *float64 `json:"at,omitempty"`
	Step *int     `json:"step,omitempty"`
	// Ids 是 styles 用:只顯示這些風格代碼(省略 = 全部)
	Ids []string `json:"ids,omitempty"`
}

const liveControlMaxMs = 24 * 3600 * 1000.0

// checkLiveControl 驗證控制指令:op 在白名單內、數值在範圍內;nSteps 是目前腳本的步數。
func checkLiveControl(op string, at *float64, step *int, nSteps int) error {
	switch op {
	case "seek":
		if at == nil {
			return badLive("seek 要寫 at(毫秒)")
		}
		if *at < 0 || *at > liveControlMaxMs || *at != *at {
			return badLive("at 要在 0 到 %d 毫秒之間", int(liveControlMaxMs))
		}
	case "select":
		if step == nil {
			return badLive("select 要寫 step(要選第幾步)")
		}
		if nSteps == 0 {
			return badLive("腳本還沒有任何步驟,沒有可以選的步驟")
		}
		// API 的 step 是索引(0 起算),訊息用 MCP 與使用者看到的 1 起算
		if *step < 0 || *step >= nSteps {
			return badLive("沒有第 %d 步:步驟要在第 1 到第 %d 步之間(目前共 %d 步,從 1 算起)", *step+1, nSteps, nSteps)
		}
	case "play", "pause", "styles":
	default:
		return badLive("op 只能是 seek、play、pause、select、styles")
	}
	return nil
}

// control 把播放控制推給訂閱的頁面(不改版本、不動腳本)。
func (l *liveScripts) control(userID, pid, op string, at *float64, step *int) error {
	return l.controlIds(userID, pid, op, at, step, nil)
}

// controlIds 同 control,多了 styles 用的 ids(風格代碼)。
func (l *liveScripts) controlIds(userID, pid, op string, at *float64, step *int, ids []string) error {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return err
	}
	steps, _ := d.script["steps"].([]any)
	if err := checkLiveControl(op, at, step, len(steps)); err != nil {
		return err
	}
	if op == "styles" {
		if err := checkStyleIDs(ids); err != nil {
			return err
		}
	}
	c := &liveControl{ID: newLiveID(), Op: op}
	switch op {
	case "seek":
		c.At = at
	case "select":
		c.Step = step
	case "styles":
		c.Ids = ids
		d.styleChoice = nil // 重新開啟:清掉先前的選擇
		d.markDirty(false)
	}
	snap := d.snapshot(false)
	snap.Control = c
	return d.pushEvent(snap)
}

// moveStep 把 steps 的第 from 個(1 起算)移到第 to 個的位置(1 起算,移完它就在第 to 個)。
func moveStep(steps []any, from, to int) ([]any, error) {
	n := len(steps)
	if from < 1 || from > n {
		return nil, badLive("沒有第 %d 步(目前共 %d 步,從 1 算起)", from, n)
	}
	if to < 1 || to > n {
		return nil, badLive("to 要在 1 到 %d 之間", n)
	}
	item := steps[from-1]
	rest := append(append([]any{}, steps[:from-1]...), steps[from:]...)
	out := append(append(append([]any{}, rest[:to-1]...), item), rest[to-1:]...)
	return out, nil
}

// liveCaptureResult 是頁面截好的圖:Image 是 PNG 的 base64。scope 決定截 svg 演員、整個舞台或單一演員(頁面回報截不到時 Error 有原因)。
type liveCaptureResult struct {
	Image    string  `json:"image,omitempty"`
	Error    string  `json:"error,omitempty"`
	Width    int     `json:"width,omitempty"`
	Height   int     `json:"height,omitempty"`
	At       float64 `json:"at"`
	Duration float64 `json:"duration"`
	// Info 是場景組預覽附的文字資料(圖層、景物與深度)
	Info json.RawMessage `json:"info,omitempty"`
}

const liveCaptureMaxBytes = 6 << 20

// liveCaptureTimeout 是等頁面回傳截圖的時間(測試會調短)。
var liveCaptureTimeout = 20 * time.Second

// capture 請頁面截一張圖並等結果;頁面沒有連著(沒有訂閱)時呼叫端已經先擋掉了。
// 佇列滿了回 503、頁面回報截不到 502、等不到 504。
func (l *liveScripts) capture(userID, pid string, at *float64, scope string) (liveCaptureResult, error) {
	return l.captureWith(userID, pid, liveCaptureReq{At: at, Scope: scope})
}

func (l *liveScripts) captureWith(userID, pid string, req liveCaptureReq) (liveCaptureResult, error) {
	id := newLiveID()
	ch := make(chan liveCaptureResult, 1)
	unlock := l.lockUser(userID)
	d, err := l.docOf(userID, pid)
	if err != nil {
		unlock()
		return liveCaptureResult{}, err
	}
	if d.captures == nil {
		d.captures = map[string]chan liveCaptureResult{}
	}
	d.captures[id] = ch
	snap := d.snapshot(false)
	req.ID = id
	snap.Capture = &req
	err = d.pushEvent(snap)
	unlock()
	defer func() {
		defer l.lockUser(userID)()
		delete(d.captures, id)
	}()
	if err != nil {
		return liveCaptureResult{}, err
	}
	timer := time.NewTimer(liveCaptureTimeout)
	defer timer.Stop()
	select {
	case r := <-ch:
		if r.Error != "" {
			return r, liveFail(http.StatusBadGateway, "capture_failed", "頁面截不到圖:%s", r.Error)
		}
		return r, nil
	case <-timer.C:
		return liveCaptureResult{}, liveFail(http.StatusGatewayTimeout, "capture_timeout", "等了 %d 秒頁面沒有回傳截圖:影片編輯器的 /member/editor 要用同一個帳號開著、切在那一頁", int(liveCaptureTimeout.Seconds()))
	}
}

// deliverCapture 收下頁面回傳的截圖;沒有人在等(已逾時)回傳 false。
func (l *liveScripts) deliverCapture(userID, id string, r liveCaptureResult) bool {
	defer l.lockUser(userID)()
	var ch chan liveCaptureResult
	for _, x := range l.libOf(userID).items { // 頁面可能已換顯示別的專案:到每個專案找
		if c, found := x.captures[id]; found {
			ch = c
			break
		}
	}
	if ch == nil {
		return false
	}
	select {
	case ch <- r:
	default:
	}
	return true
}

func newLiveID() string {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

// get 回指定專案的版本(帶素材全文)。
func (l *liveScripts) get(userID, pid string) (liveSnapshot, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return liveSnapshot{}, err
	}
	return d.snapshot(true), nil
}

// subscribe 登記一條頁面連線(SSE)。pid 是這個頁面現在顯示的專案;空字串 = 頁面在「選擇專案」畫面,沒顯示任何專案(只收 docs 與 auth_request)。
// 回傳的 first 是連上時先送的內容:顯示專案時是 script 快照,選擇專案畫面時 snap 是空的、改用 list。
func (l *liveScripts) subscribe(userID, pid string) (sub *liveSub, first liveSnapshot, list *liveDocList, cancel func(), err error) {
	defer l.lockUser(userID)()
	u := l.userOf(userID)
	var d *liveDoc
	if pid != "" {
		if d, err = l.docOf(userID, pid); err != nil {
			return nil, liveSnapshot{}, nil, nil, err
		}
	} else {
		l.libOf(userID)
	}
	sub = &liveSub{id: newLiveID(), scripts: make(chan liveSnapshot, 1), events: make(chan liveSnapshot, liveEventQueue),
		notes: make(chan liveNote, liveNoteQueue), owner: d}
	u.conns[sub] = struct{}{}
	if u.idle != nil {
		u.idle.Stop()
		u.idle = nil
	}
	if d != nil {
		d.subs[sub] = struct{}{}
		first = d.snapshot(true)
	} else {
		li := l.listLocked(userID)
		list = &li
	}
	// 連上時已經有人在等授權(例如頁面重連):補送一次提示
	for _, req := range u.pending {
		if rd := u.lib.items[req.project]; rd != nil {
			sub.notes <- liveNote{Event: "auth_request", Data: authRequestPayload(req, rd, sub, "")}
		}
	}
	return sub, first, list, func() {
		defer l.lockUser(userID)()
		delete(u.conns, sub)
		if sub.owner != nil {
			delete(sub.owner.subs, sub)
		}
		if len(u.conns) > 0 {
			return
		}
		// 最後一條連線斷了:換專案、分頁隱藏都會斷線重連,寬限內有新連線就不算頁面關閉
		if liveReconnectGrace <= 0 {
			u.pageClosedLocked()
			return
		}
		var t *time.Timer
		t = time.AfterFunc(liveReconnectGrace, func() {
			defer l.lockUser(userID)()
			if u.idle == t && len(u.conns) == 0 {
				u.idle = nil
				u.pageClosedLocked()
			}
		})
		u.idle = t
	}, nil
}

// liveNoteQueue 是每個頁面 docs/auth_request 事件佇列的長度。
const liveNoteQueue = 16

// pushNote 把事件排給一條連線(佇列滿了就丟掉,docs 之後還會有新的;auth_request 會逾時)。
func (sub *liveSub) pushNote(n liveNote) {
	select {
	case sub.notes <- n:
	default:
	}
}

// requireDisplayed 檢查這位使用者有一條連線正顯示這個專案(timeline、截圖這類要頁面回報的請求用);
// 沒有連線 409 page_not_open,有連線但沒顯示這個專案 409 project_not_displayed。專案不存在回 404。
func (l *liveScripts) requireDisplayed(userID, pid string) error {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return err
	}
	if len(d.subs) > 0 {
		return nil
	}
	if len(l.userOf(userID).conns) == 0 {
		return liveFail(http.StatusConflict, "page_not_open", "沒有頁面開著影片編輯器:請使用者用這個帳號打開 /member/editor")
	}
	return liveFail(http.StatusConflict, "project_not_displayed", "編輯器沒有顯示專案「%s」:請使用者在影片編輯器打開這個專案", d.name)
}

// liveAuthTimeout 是等頁面回答寫入授權的時間(測試會調短)。
var liveAuthTimeout = 60 * time.Second

// authRequestPayload 是 auth_request 事件的內容;connID 對每條連線不同(頁面回答時帶回來,授權就只算在那條連線上)。
func authRequestPayload(req *liveAuthReq, d *liveDoc, sub *liveSub, summary string) map[string]any {
	return map[string]any{"requestId": req.id, "project": d.id, "projectName": d.name, "summary": summary, "connId": sub.id}
}

// authorize 檢查 AI 對專案 pid 的寫入有沒有授權(契約見 docs):頁面正顯示該專案、或該專案已授權給某條存活的連線就放行;
// 沒有任何連線 409 page_not_open;否則對所有連線推 auth_request 並阻塞等到頁面回答(最多 liveAuthTimeout),拒絕或逾時 403 not_authorized。
// 不持有任何鎖地等待;同一專案同時的多個請求共用同一個提示。
func (l *liveScripts) authorize(ctx context.Context, userID, pid, summary string) error {
	unlock := l.lockUser(userID)
	d, err := l.docOf(userID, pid)
	if err != nil {
		unlock()
		return err
	}
	u := l.userOf(userID)
	if len(d.subs) > 0 {
		unlock()
		return nil
	}
	if _, ok := u.authed[pid]; ok {
		unlock()
		return nil
	}
	if len(u.conns) == 0 {
		unlock()
		return liveFail(http.StatusConflict, "page_not_open", "沒有頁面開著影片編輯器:請使用者用這個帳號打開 /member/editor,AI 才能修改專案")
	}
	req := u.pending[pid]
	if req == nil {
		req = &liveAuthReq{id: newLiveID(), project: pid, done: make(chan struct{})}
		u.pending[pid] = req
		for sub := range u.conns {
			sub.pushNote(liveNote{Event: "auth_request", Data: authRequestPayload(req, d, sub, summary)})
		}
	}
	unlock()
	timer := time.NewTimer(liveAuthTimeout)
	defer timer.Stop()
	select {
	case <-req.done:
	case <-timer.C:
		l.finishAuth(userID, req, false, "")
	case <-ctx.Done():
		return ctx.Err()
	}
	<-req.done
	if req.allowed {
		return nil
	}
	if req.reason == "page_not_open" {
		return liveFail(http.StatusConflict, "page_not_open", "編輯器頁面已關閉,沒有人可以授權")
	}
	if req.reason == "project_deleted" {
		return docNotFound(pid)
	}
	return liveFail(http.StatusForbidden, "not_authorized", "使用者在編輯器拒絕了這次修改,或 %d 秒內沒有回應", int(liveAuthTimeout.Seconds()))
}

// finishAuth 結束一個授權請求(只結束一次):放行或拒絕,喚醒所有等它的請求。
func (l *liveScripts) finishAuth(userID string, req *liveAuthReq, allow bool, reason string) {
	defer l.lockUser(userID)()
	u := l.userOf(userID)
	if u.pending[req.project] != req {
		return // 已經被回答、逾時或清掉了
	}
	delete(u.pending, req.project)
	req.allowed = allow
	req.reason = reason
	close(req.done)
	u.resolvedLocked(req)
}

// answerAuth 收下頁面對授權請求的回答。允許時把專案授權給 connID 那條連線(connID 空白或找不到就授權給目前所有連線)。
func (l *liveScripts) answerAuth(userID, requestID, connID string, allow bool) error {
	defer l.lockUser(userID)()
	u := l.userOf(userID)
	var req *liveAuthReq
	for _, r := range u.pending {
		if r.id == requestID {
			req = r
		}
	}
	if req == nil {
		return liveFail(http.StatusNotFound, "request_not_found", "找不到這個授權請求(已經回答過、逾時,或頁面已關閉)")
	}
	if allow {
		u.authed[req.project] = struct{}{} // 授權記在使用者層級(connID 只用來辨識是哪個頁面回答的,不再限定那條連線)
	}
	delete(u.pending, req.project)
	req.allowed = allow
	close(req.done)
	u.resolvedLocked(req) // 其他開著的頁面也收回提示
	return nil
}

// grantAll 把專案授權給這位使用者(建立專案者自動授權);沒有連線就沒有東西可授權。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) grantAll(userID, pid string) {
	u := l.userOf(userID)
	if len(u.conns) > 0 {
		u.authed[pid] = struct{}{}
	}
}

// liveGate 是 handler 的共用檢查:從 ?project= 取專案 id(沒帶 400 project_required),
// write 為 true 時再做寫入授權(見 authorize),display 為 true 時要求頁面正顯示該專案(timeline、截圖)。失敗已寫回應,回傳 false。
func (s *Server) liveGate(w http.ResponseWriter, r *http.Request, user store.User, write, display bool) (string, bool) {
	pid := strings.TrimSpace(r.URL.Query().Get("project"))
	var err error
	switch {
	case pid == "":
		_, err = s.live.docOf2(user.ID, pid)
	case display:
		err = s.live.requireDisplayed(user.ID, pid)
	case write:
		err = s.liveAuthorize(r, user.ID, pid)
	default:
		_, err = s.live.docOf2(user.ID, pid)
	}
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return "", false
	}
	return pid, true
}

// liveAuthorize 只對 AI(沒帶網站登入 cookie:CLI 權杖或 MCP 的 bearer 請求)做寫入授權;
// 用瀏覽器 cookie 登入的請求視為使用者本人,不檢查授權、也不要求頁面開著(只確認專案存在)。
func (s *Server) liveAuthorize(r *http.Request, userID, pid string) error {
	if _, err := r.Cookie(sessionCookie); err == nil {
		_, err := s.live.docOf2(userID, pid)
		return err
	}
	return s.live.authorize(r.Context(), userID, pid, liveSummary(r))
}

// projectOf 回請求 ?project= 帶的專案 id(已經過 liveGate 檢查有帶)。
func projectOf(r *http.Request) string {
	return strings.TrimSpace(r.URL.Query().Get("project"))
}

// liveScript 回專案目前的腳本(找不到專案回 nil;之後的寫入會回正式的錯誤)。
func (s *Server) liveScript(userID, pid string) map[string]any {
	snap, err := s.live.get(userID, pid)
	if err != nil {
		return nil
	}
	return snap.Script
}

// liveSummary 是給使用者看的寫入說明(授權提示用)。
func liveSummary(r *http.Request) string {
	return r.Method + " " + r.URL.Path
}

// docOf2 是 docOf 的加鎖版,只檢查專案 id 有帶且存在。
func (l *liveScripts) docOf2(userID, pid string) (*liveDoc, error) {
	defer l.lockUser(userID)()
	return l.docOf(userID, pid)
}

// setReport 收下頁面的載入結果;時間表另存(不放進 report),超量被截斷時回傳 truncated=true。
func (l *liveScripts) setReport(userID, pid string, b liveReportBody) (truncated bool, err error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return false, err
	}
	if b.Version != d.version {
		return false, fmt.Errorf("回報的是第 %d 版,目前是第 %d 版", b.Version, d.version)
	}
	if b.Timeline != nil {
		truncated = b.Timeline.clamp()
	}
	d.report = &liveReport{Version: b.Version, Error: b.Error, Duration: b.Duration, At: time.Now()}
	d.timeline = b.Timeline
	d.timelineTruncated = truncated
	return truncated, nil
}

// errLiveScript 是即時腳本的請求錯誤,帶 HTTP 狀態碼與錯誤代碼(badLive 是 400 invalid_script)。
type errLiveScript struct {
	status int
	code   string
	msg    string
}

func (e errLiveScript) Error() string { return e.msg }

func badLive(format string, a ...any) error {
	return errLiveScript{http.StatusBadRequest, "invalid_script", fmt.Sprintf(format, a...)}
}

// liveFail 是指定狀態碼與錯誤代碼的請求錯誤。
func liveFail(status int, code, format string, a ...any) error {
	return errLiveScript{status, code, fmt.Sprintf(format, a...)}
}

// liveStatus 回錯誤的 HTTP 狀態碼(不是 errLiveScript 就是 500)。
func liveStatus(err error) int {
	var e errLiveScript
	if errors.As(err, &e) {
		return e.status
	}
	return http.StatusInternalServerError
}

// liveMemberActors 是一般會員(非管理員)目前能用的演員;其他演員(含會執行 html 的)只有管理員能用。
var liveMemberActors = map[string]bool{"svg": true}

// checkMemberCast 檢查非管理員寫入的腳本只用開放的演員。
func checkMemberCast(s map[string]any) error {
	cast, _ := s["cast"].(map[string]any)
	for id, c := range cast {
		e, _ := c.(map[string]any)
		if a, _ := e["actor"].(string); !liveMemberActors[a] {
			return liveFail(http.StatusForbidden, "actor_admin_only", "cast.%s 的演員 %q 目前只有管理員能用;一般會員目前只開放 svg 演員(把畫面畫成 svg)", id, a)
		}
	}
	return nil
}

// checkLiveScript 只檢查結構(cast 是物件、至少一位演員、steps 是物件的陣列);演員認不認得動作由頁面載入時檢查並回報。
func checkLiveScript(s map[string]any) error {
	cast, ok := s["cast"].(map[string]any)
	if !ok || len(cast) == 0 {
		return badLive("腳本要有 cast(演員表),至少一位演員,例如 {\"b\": {\"actor\": \"browser\"}}")
	}
	for id, c := range cast {
		e, ok := c.(map[string]any)
		if !ok {
			return badLive("cast.%s 要是物件", id)
		}
		if a, _ := e["actor"].(string); a == "" {
			return badLive("cast.%s 要寫 actor(演員名稱)", id)
		}
	}
	if scriptscene.HasChapters(s) {
		if _, err := scriptscene.Expand(s); err != nil {
			return badLive("%v", err)
		}
		return nil
	}
	steps, ok := s["steps"].([]any)
	if !ok {
		return badLive("腳本要有 steps(步驟的陣列)或 chapters(章節)")
	}
	for i, st := range steps {
		if _, ok := st.(map[string]any); !ok {
			return badLive("第 %d 步要是物件", i+1)
		}
	}
	return nil
}

// editAsSteps 讓局部修改工具(場景、示範項目、演員…)也能改章節格式的腳本:先展開成內部結構給 change 改,
// 改完收回章節格式。change 整份換掉腳本(結果不是展開結果)時原樣使用。
func editAsSteps(script map[string]any, change func(map[string]any) (map[string]any, error)) (map[string]any, error) {
	if !scriptscene.HasChapters(script) {
		return change(script)
	}
	flat, err := scriptscene.ExpandForEdit(script)
	if err != nil {
		return nil, badLive("%v", err)
	}
	next, err := change(flat)
	if err != nil {
		return nil, err
	}
	out, err := scriptscene.Collapse(next)
	if err != nil {
		return nil, badLive("%v", err)
	}
	return out, nil
}

// stepsForm 給唯讀查詢用:章節格式展開成內部結構(展開失敗就原樣回傳,寫入時本來就擋下不合格的)。
func stepsForm(script map[string]any) map[string]any {
	// 和 editAsSteps 用同一種展開:讀到的內容與雜湊要對得上,場景走位(blocking)也照原本寫的顯示
	if flat, err := scriptscene.ExpandForEdit(script); err == nil {
		return flat
	}
	return script
}

func cloneJSON(v map[string]any) map[string]any {
	b, _ := json.Marshal(v)
	var out map[string]any
	_ = json.Unmarshal(b, &out)
	return out
}

func readLiveBody(w http.ResponseWriter, r *http.Request, v any) error {
	return readLiveBodyMax(w, r, v, liveScriptMaxBytes)
}

func readLiveBodyMax(w http.ResponseWriter, r *http.Request, v any, max int64) error {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, max))
	if err != nil {
		return badLive("內容太大(上限 %d KB)", max>>10)
	}
	if err := json.Unmarshal(b, v); err != nil {
		return badLive("不是正確的 JSON:%v", err)
	}
	return nil
}

func writeLive(w http.ResponseWriter, snap liveSnapshot, err error) {
	if err != nil {
		var e errLiveScript
		if errors.As(err, &e) {
			writeError(w, e.status, e.code, e.msg)
			return
		}
		writeError(w, http.StatusInternalServerError, "internal", "伺服器錯誤")
		return
	}
	writeJSON(w, http.StatusOK, snap)
}

// stepIndex 把網址的第 n 步(1 起算)換成陣列索引。
func stepIndex(r *http.Request, steps []any) (int, error) {
	n, err := strconv.Atoi(r.PathValue("n"))
	if err != nil || n < 1 || n > len(steps) {
		return 0, badLive("沒有第 %s 步(目前共 %d 步,從 1 算起)", r.PathValue("n"), len(steps))
	}
	return n - 1, nil
}

func (s *Server) handleLiveGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, snap)
}

func (s *Server) handleLivePut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Script map[string]any `json:"script"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Script == nil {
		writeLive(w, liveSnapshot{}, badLive("要寫 script(整份腳本)"))
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(map[string]any) (map[string]any, error) { return body.Script, nil })
	writeLive(w, snap, err)
}

// handleLiveCapture:MCP 要一張目前舞台的截圖(POST /api/live-script/capture {"at": 毫秒?})。
func (s *Server) handleLiveCapture(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, true)
	if !ok {
		return
	}
	var body struct {
		At      *float64            `json:"at"`
		Scope   string              `json:"scope"`
		Scenery *liveSceneryPreview `json:"scenery"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Scope != "" && !liveScope.MatchString(body.Scope) {
		writeLive(w, liveSnapshot{}, badLive("scope 只能是 svg、stage 或 actor:<代號>(代號為英數、底線、連字號,最長 40 字)"))
		return
	}
	req := liveCaptureReq{At: body.At, Scope: strings.TrimSpace(body.Scope)}
	if body.Scenery != nil {
		if err := body.Scenery.check(); err != nil {
			writeLive(w, liveSnapshot{}, err)
			return
		}
		// 舊版頁面不認得這個 scope,會回「截不到」而不是截錯畫面
		req.Scope, req.Scenery = "scenery", body.Scenery
	}
	res, err := s.live.captureWith(user.ID, pid, req)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// handleLiveCaptureDeliver:頁面把截好的圖交回來(POST /api/live-script/capture/{id})。
func (s *Server) handleLiveCaptureDeliver(w http.ResponseWriter, r *http.Request, user store.User) {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, liveCaptureMaxBytes))
	if err != nil {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "截圖太大")
		return
	}
	var res liveCaptureResult
	if err := json.Unmarshal(b, &res); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", "不是正確的 JSON")
		return
	}
	if res.Image == "" && res.Error == "" {
		writeError(w, http.StatusBadRequest, "invalid_capture", "要有 image(截好的圖)或 error(截不到的原因)")
		return
	}
	if !s.live.deliverCapture(user.ID, r.PathValue("id"), res) {
		writeError(w, http.StatusGone, "capture_gone", "這個截圖請求已經結束")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleLiveAssetPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body liveAsset
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	snap, err := s.live.setAsset(user.ID, pid, r.PathValue("name"), &body)
	writeLive(w, snap, err)
}

func (s *Server) handleLiveAssetDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	snap, err := s.live.setAsset(user.ID, pid, r.PathValue("name"), nil)
	writeLive(w, snap, err)
}

func (s *Server) handleLiveStepAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Step map[string]any `json:"step"`
		At   *int           `json:"at"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Step == nil {
		writeLive(w, liveSnapshot{}, badLive("要寫 step(一步的內容)"))
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		at := len(steps)
		if body.At != nil {
			if *body.At < 0 || *body.At > len(steps) {
				return nil, badLive("at 要在 0 到 %d 之間", len(steps))
			}
			at = *body.At
		}
		next := append(append(append([]any{}, steps[:at]...), body.Step), steps[at:]...)
		sc["steps"] = next
		return sc, nil
	})
	writeLive(w, snap, err)
}

func (s *Server) handleLiveStepUpdate(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Set map[string]any `json:"set"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if len(body.Set) == 0 {
		writeLive(w, liveSnapshot{}, badLive("要寫 set(要改的欄位;值寫 null 代表刪掉)"))
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		i, err := stepIndex(r, steps)
		if err != nil {
			return nil, err
		}
		step, _ := steps[i].(map[string]any)
		for k, v := range body.Set {
			if v == nil {
				delete(step, k)
			} else {
				step[k] = v
			}
		}
		if len(step) == 0 {
			return nil, badLive("第 %d 步的欄位都刪光了,要刪掉整步請用刪除", i+1)
		}
		return sc, nil
	})
	writeLive(w, snap, err)
}

func (s *Server) handleLiveStepDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		i, err := stepIndex(r, steps)
		if err != nil {
			return nil, err
		}
		sc["steps"] = append(append([]any{}, steps[:i]...), steps[i+1:]...)
		return sc, nil
	})
	writeLive(w, snap, err)
}

func (s *Server) handleLiveReport(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	var body liveReportBody
	if err := readLiveBodyMax(w, r, &body, liveReportMaxBytes); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	truncated, err := s.live.setReport(user.ID, pid, body)
	if err != nil {
		var le errLiveScript
		if errors.As(err, &le) {
			writeLive(w, liveSnapshot{}, err)
			return
		}
		writeError(w, http.StatusConflict, "stale_version", err.Error())
		return
	}
	if truncated {
		writeJSON(w, http.StatusOK, map[string]any{"version": body.Version, "truncated": true})
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// handleLiveControl:MCP 請頁面控制播放(POST /api/live-script/control {"op","at"?,"step"?})。
func (s *Server) handleLiveControl(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, true)
	if !ok {
		return
	}
	var body struct {
		Op   string   `json:"op"`
		At   *float64 `json:"at"`
		Step *int     `json:"step"`
		Ids  []string `json:"ids"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if err := s.live.controlIds(user.ID, pid, body.Op, body.At, body.Step, body.Ids); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// liveTimelineResp 是 GET /api/live-script/timeline 的內容。
type liveTimelineResp struct {
	// Version 是文件目前的版本;ReportVersion 是最近一次回報的版本(沒回報過是 -1)
	Version       int `json:"version"`
	ReportVersion int `json:"reportVersion"`
	// Stale 為 true 代表沒有可信的 timeline:回報比文件舊、沒有 timeline(不是編輯器頁),或這一版載入失敗
	Stale bool `json:"stale"`
	// Failed 為 true 代表頁面已回報「目前這一版」載入失敗(此時 Stale=true、ReportVersion>=Version、Error 有原因),
	// 呼叫端不用再等時間表
	Failed bool `json:"failed,omitempty"`
	// Error 是最近一次回報的錯誤(ReportVersion 那一版的)
	Error    string        `json:"error,omitempty"`
	Duration float64       `json:"duration"`
	Timeline *liveTimeline `json:"timeline,omitempty"`
	// Truncated 代表時間表回報時超量被截斷過
	Truncated bool `json:"truncated,omitempty"`
}

func (l *liveScripts) timeline(userID, pid string) (liveTimelineResp, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return liveTimelineResp{}, err
	}
	res := liveTimelineResp{Version: d.version, ReportVersion: -1, Stale: true}
	if d.report == nil {
		return res, nil
	}
	res.ReportVersion = d.report.Version
	res.Error = d.report.Error
	res.Duration = d.report.Duration
	current := d.report.Version >= d.version
	switch {
	case current && d.report.Error != "":
		res.Failed = true // 這一版載入失敗:Stale 維持 true,帶 ReportVersion 與 Error 讓呼叫端立刻看到
	case current && d.timeline != nil:
		res.Stale = false
		res.Timeline = d.timeline
		res.Truncated = d.timelineTruncated
	}
	return res, nil
}

func (s *Server) handleLiveTimeline(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, true)
	if !ok {
		return
	}
	res, err := s.live.timeline(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// handleLiveStepMove:把第 n 步移到第 to 步的位置(POST /api/live-script/steps/{n}/move {"to": m})。
func (s *Server) handleLiveStepMove(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		To int `json:"to"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		from, err := strconv.Atoi(r.PathValue("n"))
		if err != nil {
			return nil, badLive("沒有第 %s 步", r.PathValue("n"))
		}
		next, err := moveStep(steps, from, body.To)
		if err != nil {
			return nil, err
		}
		sc["steps"] = next
		return sc, nil
	})
	writeLive(w, snap, err)
}

// handleLiveStepDuplicate:複製第 n 步,放在它後面(POST /api/live-script/steps/{n}/duplicate)。
func (s *Server) handleLiveStepDuplicate(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	snap, err := s.live.updateChecked(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		i, err := stepIndex(r, steps)
		if err != nil {
			return nil, err
		}
		sc["steps"] = append(append(append([]any{}, steps[:i+1]...), duplicateStep(steps, i)), steps[i+1:]...)
		return sc, nil
	})
	writeLive(w, snap, err)
}

// duplicateStep 深複製第 i 步(0 起算)。步驟有 id 時副本改成 <id>-copy(撞名就 -copy2、-copy3…),
// 讓互動點、場景能用新 id 定位到副本;demo[].id 與 scenes[].id 只在同一個互動點內有效,副本裡照舊。
func duplicateStep(steps []any, i int) any {
	b, _ := json.Marshal(steps[i])
	var cp any
	_ = json.Unmarshal(b, &cp)
	m, ok := cp.(map[string]any)
	if !ok {
		return cp
	}
	id, _ := m["id"].(string)
	if id == "" {
		return cp
	}
	used := map[string]bool{}
	for _, st := range steps {
		if sm, ok := st.(map[string]any); ok {
			if sid, _ := sm["id"].(string); sid != "" {
				used[sid] = true
			}
		}
	}
	next := id + "-copy"
	for n := 2; used[next]; n++ {
		next = id + "-copy" + strconv.Itoa(n)
	}
	m["id"] = next
	return m
}

// liveHeartbeat 是 SSE 的心跳間隔:讓中間的代理不要因為沒有資料而斷線,也讓伺服器發現頁面已經關掉。
var liveHeartbeat = 20 * time.Second

// handleLiveEvents 是頁面的 SSE:腳本新版本、控制、截圖都用 event: script 送(格式和以前一樣,前端看 capture/control 欄位分辨)。
// 腳本通道只留最新一版;控制與截圖有自己的佇列,送之前先把還沒送的新版本送出去,保持順序。
func (s *Server) handleLiveEvents(w http.ResponseWriter, r *http.Request, user store.User) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "internal", "不支援即時推播")
		return
	}
	sub, first, list, cancel, err := s.live.subscribe(user.ID, projectOf(r))
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	defer cancel()
	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	send := func(snap liveSnapshot) bool {
		b, err := json.Marshal(snap)
		if err != nil {
			return false
		}
		if _, err := fmt.Fprintf(w, "event: script\ndata: %s\n\n", b); err != nil {
			return false
		}
		flusher.Flush()
		return true
	}
	sendNote := func(n liveNote) bool {
		b, err := json.Marshal(n.Data)
		if err != nil {
			return false
		}
		if _, err := fmt.Fprintf(w, "event: %s\ndata: %s\n\n", n.Event, b); err != nil {
			return false
		}
		flusher.Flush()
		return true
	}
	if list != nil { // 選擇專案畫面:沒有專案內容,先送專案清單
		if !sendNote(liveNote{Event: "docs", Data: *list}) {
			return
		}
	} else if !send(first) {
		return
	}
	tick := time.NewTicker(liveHeartbeat)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case n := <-sub.notes:
			if !sendNote(n) {
				return
			}
		case snap := <-sub.scripts:
			if !send(snap) {
				return
			}
		case ev := <-sub.events:
			select {
			case snap := <-sub.scripts:
				if !send(snap) {
					return
				}
			default:
			}
			if !send(ev) {
				return
			}
		case <-tick.C:
			if _, err := fmt.Fprint(w, ": ping\n\n"); err != nil {
				return
			}
			flusher.Flush()
		}
	}
}

// handleLiveAuth:頁面回答寫入授權請求(POST /api/live-script/auth {"requestId","allow":true|false,"connId"?});不需要 project。
// connId 是 auth_request 事件帶給這條連線的代號,帶了就只授權給這條連線;沒帶就授權給目前所有連線。
func (s *Server) handleLiveAuth(w http.ResponseWriter, r *http.Request, user store.User) {
	var body struct {
		RequestID string `json:"requestId"`
		Allow     bool   `json:"allow"`
		ConnID    string `json:"connId"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.RequestID == "" {
		writeLive(w, liveSnapshot{}, badLive("要寫 requestId"))
		return
	}
	if err := s.live.answerAuth(user.ID, body.RequestID, body.ConnID, body.Allow); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// serveSSE 先送 first,之後 ch 每來一筆送一筆(event 是事件名),直到瀏覽器斷線。
func serveSSE[T any](w http.ResponseWriter, r *http.Request, flusher http.Flusher, event string, first T, ch <-chan T) {
	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	send := func(snap T) bool {
		b, err := json.Marshal(snap)
		if err != nil {
			return false
		}
		if _, err := fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, b); err != nil {
			return false
		}
		flusher.Flush()
		return true
	}
	if !send(first) {
		return
	}
	tick := time.NewTicker(liveHeartbeat)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case snap := <-ch:
			if !send(snap) {
				return
			}
		case <-tick.C:
			if _, err := fmt.Fprint(w, ": ping\n\n"); err != nil {
				return
			}
			flusher.Flush()
		}
	}
}
