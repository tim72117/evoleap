package api

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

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
//   GET    /api/live-projects             專案(一支影片)清單與目前開啟的是哪個 {"current","items":[{id,name,steps,version,createdAt,updatedAt,styleName}]};
//                                          POST 建立並切換 {"name"?,"inherit"?};GET /{id} 唯讀取得腳本與素材(不切換);POST /{id}/open 切換;PATCH /{id} 改名 {"name"};DELETE /{id} 刪除(見 livedocs.go)。
//                                          其他即時腳本端點都作用在「目前開啟的專案」;每個 snapshot 帶 docId、docName、docs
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
	// owner 是目前持有這個訂閱的專案(切換專案時跟著搬,只在持有這位使用者的鎖時讀寫)
	owner   *liveDoc
	scripts chan liveSnapshot
	events  chan liveSnapshot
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
	// DocID、DocName 是目前開啟的專案(一支影片),Docs 是這位管理員所有專案(依建立順序);前端靠它們判斷切換
	DocID   string       `json:"docId"`
	DocName string       `json:"docName"`
	Docs    []liveDocRef `json:"docs"`
}

// liveUser 是一位使用者的全部即時腳本狀態,有自己的鎖:不同使用者的請求互不等待。
// mu 保護這位使用者的 lib、cur,以及他所有專案(liveDoc)、訂閱(liveSub)的內容。
type liveUser struct {
	mu sync.Mutex
	// lib 是這位使用者全部的專案(見 livedocs.go),cur 是他「目前開啟的專案」;都在第一次存取時建立
	lib *liveLib
	cur *liveDoc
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
	pendMu  sync.Mutex
	pend    livePending
	flushMu sync.Mutex
}

func newLiveScripts() *liveScripts {
	return &liveScripts{users: map[string]*liveUser{},
		pend: livePending{dirty: map[*liveDoc]int{}, cur: map[string]string{}, curTries: map[string]int{}}}
}

// userOf 回這位使用者的狀態(沒有就建一個空的);只短暫持有 l.mu。
func (l *liveScripts) userOf(userID string) *liveUser {
	l.mu.Lock()
	defer l.mu.Unlock()
	u := l.users[userID]
	if u == nil {
		u = &liveUser{}
		l.users[userID] = u
	}
	return u
}

// lockUser 鎖住這位使用者,回傳解鎖函式:`defer l.lockUser(userID)()`。
func (l *liveScripts) lockUser(userID string) func() {
	u := l.userOf(userID)
	u.mu.Lock()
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

// doc 回這位使用者目前開啟的專案;第一次存取時建立預設專案(有資料庫就先讀資料庫)。呼叫時要持有這位使用者的鎖。
func (l *liveScripts) doc(userID string) *liveDoc {
	u := l.userOf(userID)
	if l.persist != nil && u.cur != nil && u.lib.volatile && !u.lib.touched && time.Since(u.lib.failedAt) > liveRetryAfter {
		return l.loadUser(userID, u) // 之前讀取失敗又還沒人改過:再試著讀一次
	}
	if u.cur == nil {
		if l.persist != nil {
			return l.loadUser(userID, u)
		}
		lib := &liveLib{items: map[string]*liveDoc{}, l: l, userID: userID}
		d := lib.add(liveDefaultDocName, false)
		lib.current = d.id
		u.lib = lib
		u.cur = d
	}
	return u.cur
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
			return liveFail(http.StatusConflict, "page_not_open", "沒有頁面切在即時腳本頁")
		}
		return liveFail(http.StatusServiceUnavailable, "page_busy", "頁面來不及處理(控制與截圖的佇列滿了),稍後再試")
	}
	return nil
}

// update 在鎖裡改腳本(不跑腳本檢查,給內部與測試用;寫入路徑用 updateChecked);改成功就加版本並推給訂閱的頁面。回傳的快照只帶素材名稱。
func (l *liveScripts) update(userID string, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, false, false, false, change)
}

// updateChecked 同 update,但寫入前用腳本檢查器檢查(見 livecheck.go):有新增 error 就拒絕(不加版本、不推送);
// skip 為 true 略過檢查。回傳的快照帶 Check。
func (l *liveScripts) updateChecked(userID string, skip bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, true, skip, false, change)
}

// updateNative 同 updateChecked,但 change 直接拿原始腳本(章節格式不展開),給章節與場景的結構操作用。
func (l *liveScripts) updateNative(userID string, skip bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	return l.doUpdate(userID, true, skip, true, change)
}

func (l *liveScripts) doUpdate(userID string, check, skip, native bool, change func(script map[string]any) (map[string]any, error)) (liveSnapshot, error) {
	defer l.lockUser(userID)()
	d := l.doc(userID)
	var next map[string]any
	var err error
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
	var rep *liveCheck
	if check {
		if skip {
			rep = &liveCheck{Errors: []checkIssue{}, Warnings: []checkIssue{}, Skipped: true, Note: checkSkippedNote}
		} else {
			rep = evalCheck(d.script, next)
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
func (l *liveScripts) setAsset(userID, name string, a *liveAsset) (liveSnapshot, error) {
	if !liveAssetName.MatchString(name) {
		return liveSnapshot{}, badLive("素材名稱只能用小寫英數與連字號(最長 40 字),例如 my-page")
	}
	defer l.lockUser(userID)()
	d := l.doc(userID)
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
func (l *liveScripts) control(userID, op string, at *float64, step *int) error {
	return l.controlIds(userID, op, at, step, nil)
}

// controlIds 同 control,多了 styles 用的 ids(風格代碼)。
func (l *liveScripts) controlIds(userID, op string, at *float64, step *int, ids []string) error {
	defer l.lockUser(userID)()
	d := l.doc(userID)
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
}

const liveCaptureMaxBytes = 6 << 20

// liveCaptureTimeout 是等頁面回傳截圖的時間(測試會調短)。
var liveCaptureTimeout = 20 * time.Second

// capture 請頁面截一張圖並等結果;頁面沒有連著(沒有訂閱)時呼叫端已經先擋掉了。
// 佇列滿了回 503、頁面回報截不到 502、等不到 504。
func (l *liveScripts) capture(userID string, at *float64, scope string) (liveCaptureResult, error) {
	id := newLiveID()
	ch := make(chan liveCaptureResult, 1)
	unlock := l.lockUser(userID)
	d := l.doc(userID)
	if d.captures == nil {
		d.captures = map[string]chan liveCaptureResult{}
	}
	d.captures[id] = ch
	snap := d.snapshot(false)
	snap.Capture = &liveCaptureReq{ID: id, At: at, Scope: scope}
	err := d.pushEvent(snap)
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
	l.doc(userID)
	var ch chan liveCaptureResult
	for _, x := range l.userOf(userID).lib.items { // 截圖送出後可能已切換專案:到每個專案找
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

// get 回目前的版本(帶素材全文)。
func (l *liveScripts) get(userID string) liveSnapshot {
	defer l.lockUser(userID)()
	return l.doc(userID).snapshot(true)
}

func (l *liveScripts) subscribe(userID string) (*liveSub, liveSnapshot, func()) {
	defer l.lockUser(userID)()
	d := l.doc(userID)
	sub := &liveSub{scripts: make(chan liveSnapshot, 1), events: make(chan liveSnapshot, liveEventQueue), owner: d}
	d.subs[sub] = struct{}{}
	return sub, d.snapshot(true), func() {
		defer l.lockUser(userID)()
		delete(sub.owner.subs, sub) // 切換專案後訂閱掛在別的專案上:從目前持有它的專案刪
	}
}

// watching 回報這個帳號現在有沒有切在即時腳本頁。
func (l *liveScripts) watching(userID string) bool {
	defer l.lockUser(userID)()
	return len(l.doc(userID).subs) > 0
}

// requireLivePage 讓讀、改即時腳本只在這個帳號切到該頁時可用;不行就回 409 並回傳 false。
func (s *Server) requireLivePage(w http.ResponseWriter, user store.User) bool {
	if s.live.watching(user.ID) {
		return true
	}
	writeError(w, http.StatusConflict, "page_not_open", fmt.Sprintf("%s 現在沒有切在即時腳本頁:用這個帳號登入網站、打開並切到影片編輯器的 /member/editor 再試", user.Email))
	return false
}

// setReport 收下頁面的載入結果;時間表另存(不放進 report),超量被截斷時回傳 truncated=true。
func (l *liveScripts) setReport(userID string, b liveReportBody) (truncated bool, err error) {
	defer l.lockUser(userID)()
	d := l.doc(userID)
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
	if !s.requireLivePage(w, user) {
		return
	}
	writeJSON(w, http.StatusOK, s.live.get(user.ID))
}

func (s *Server) handleLivePut(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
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
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(map[string]any) (map[string]any, error) { return body.Script, nil })
	writeLive(w, snap, err)
}

// handleLiveCapture:MCP 要一張目前舞台的截圖(POST /api/live-script/capture {"at": 毫秒?})。
func (s *Server) handleLiveCapture(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	var body struct {
		At    *float64 `json:"at"`
		Scope string   `json:"scope"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Scope != "" && !liveScope.MatchString(body.Scope) {
		writeLive(w, liveSnapshot{}, badLive("scope 只能是 svg、stage 或 actor:<代號>(代號為英數、底線、連字號,最長 40 字)"))
		return
	}
	res, err := s.live.capture(user.ID, body.At, strings.TrimSpace(body.Scope))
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
	if !s.requireLivePage(w, user) {
		return
	}
	var body liveAsset
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	snap, err := s.live.setAsset(user.ID, r.PathValue("name"), &body)
	writeLive(w, snap, err)
}

func (s *Server) handleLiveAssetDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	snap, err := s.live.setAsset(user.ID, r.PathValue("name"), nil)
	writeLive(w, snap, err)
}

func (s *Server) handleLiveStepAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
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
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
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
	if !s.requireLivePage(w, user) {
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
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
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
	if !s.requireLivePage(w, user) {
		return
	}
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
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
	var body liveReportBody
	if err := readLiveBodyMax(w, r, &body, liveReportMaxBytes); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	truncated, err := s.live.setReport(user.ID, body)
	if err != nil {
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
	if !s.requireLivePage(w, user) {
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
	if err := s.live.controlIds(user.ID, body.Op, body.At, body.Step, body.Ids); err != nil {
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

func (l *liveScripts) timeline(userID string) liveTimelineResp {
	defer l.lockUser(userID)()
	d := l.doc(userID)
	res := liveTimelineResp{Version: d.version, ReportVersion: -1, Stale: true}
	if d.report == nil {
		return res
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
	return res
}

func (s *Server) handleLiveTimeline(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	writeJSON(w, http.StatusOK, s.live.timeline(user.ID))
}

// handleLiveStepMove:把第 n 步移到第 to 步的位置(POST /api/live-script/steps/{n}/move {"to": m})。
func (s *Server) handleLiveStepMove(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	var body struct {
		To int `json:"to"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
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
	if !s.requireLivePage(w, user) {
		return
	}
	snap, err := s.live.updateChecked(user.ID, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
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
	sub, first, cancel := s.live.subscribe(user.ID)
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
	if !send(first) {
		return
	}
	tick := time.NewTicker(liveHeartbeat)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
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
