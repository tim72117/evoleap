package api

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/store"
)

// 多專案:一個專案 = 一支影片 = 一個 liveDoc(各自有腳本、素材、專案設定檔、風格選擇、報告與時間表)。
// 每位管理員有一個專案庫(liveLib,工作副本在記憶體、存進資料庫)。後端不記「目前開哪個專案」:
// 專案內容的請求(/api/live-script/*、/api/live-project)每次都用 ?project=<id> 指定,沒帶 400 project_required、找不到 404 project_not_found;
// 專案庫可以是空的(也不會自動補預設專案)。頁面現在顯示哪個專案,看它連的 SSE(GET /api/live-script/events?project=<id>,不帶 = 選擇專案畫面)。
// 注意:單數的 /api/live-project 是某個專案的設定檔;這裡的複數 /api/live-projects 是專案本身的管理。
//
//	GET    /api/live-projects              {"items":[{id,name,steps,version,createdAt,updatedAt,styleName}]}(依建立順序)
//	POST   /api/live-projects              {"name"?,"inherit"?} 建立空白專案,不切換;回 {"id":"<新 id>","items":[...]}。inherit=true 且 "from":"<來源專案 id>" 時複製它設定檔的 style、audience、brand
//	PATCH  /api/live-projects/{id}         {"name"} 改名(寫入,要授權)
//	DELETE /api/live-projects/{id}         刪除(寫入,要授權;最後一個也可以刪)
//
// 建立、改名、刪除會對所有連線推更新:顯示專案的連線收 script 快照(版本不變),選擇專案畫面的連線收 docs 事件。
// 建立專案的人自動對該專案取得授權(授權給呼叫當下所有存活的連線)。

const (
	liveDefaultDocName = "未命名影片"
	liveDocMax         = 20
)

// liveLib 是一位使用者的專案庫。
type liveLib struct {
	order []string
	items map[string]*liveDoc
	// l、userID 是所屬的 liveScripts 與使用者(寫回資料庫用);volatile 代表從資料庫讀取失敗,只放記憶體不寫回
	l        *liveScripts
	userID   string
	volatile bool
	// failedAt 是 volatile 的讀取失敗時間;touched 代表 volatile 期間已經有人改過(只在記憶體),這時不再重新載入,免得蓋掉改動
	failedAt time.Time
	touched  bool
}

// liveDocRef 是 snapshot 裡的專案簡述。
type liveDocRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// liveDocItem 是專案清單的一項。
type liveDocItem struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Steps     int       `json:"steps"`
	Version   int       `json:"version"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
	StyleName string    `json:"styleName"`
	// Source 是專案載入自哪份課程腳本(沒有就省略)
	Source *liveSource `json:"source,omitempty"`
}

type liveDocList struct {
	Items []liveDocItem `json:"items"`
}

// liveDocCreated 是建立專案的回應:新專案的 id 與清單。
type liveDocCreated struct {
	ID string `json:"id"`
	liveDocList
}

// add 在庫裡新增一個專案。
func (lib *liveLib) add(name string, setTitle bool) *liveDoc {
	now := time.Now()
	d := &liveDoc{id: newLiveID(), name: name, createdAt: now, updatedAt: now, lib: lib,
		script: emptyLiveScript(), subs: map[*liveSub]struct{}{}}
	if setTitle {
		d.script["title"] = name
	}
	lib.items[d.id] = d
	lib.order = append(lib.order, d.id)
	return d
}

func (lib *liveLib) refs() []liveDocRef {
	if lib == nil {
		return []liveDocRef{}
	}
	out := make([]liveDocRef, 0, len(lib.order))
	for _, id := range lib.order {
		out = append(out, liveDocRef{ID: id, Name: lib.items[id].name})
	}
	return out
}

// uniqueName 讓名稱在庫內不重複(同名加 2、3 後綴);exclude 是改名時自己的 id。
func (lib *liveLib) uniqueName(base, exclude string) string {
	taken := func(n string) bool {
		for id, d := range lib.items {
			if id != exclude && d.name == n {
				return true
			}
		}
		return false
	}
	if !taken(base) {
		return base
	}
	for i := 2; ; i++ {
		suffix := " " + strconv.Itoa(i)
		name := truncRunes(base, liveProjectMaxName-utf8.RuneCountInString(suffix)) + suffix
		if !taken(name) {
			return name
		}
	}
}

func (l *liveScripts) listLocked(userID string) liveDocList {
	lib := l.libOf(userID)
	out := liveDocList{Items: make([]liveDocItem, 0, len(lib.order))}
	for _, id := range lib.order {
		d := lib.items[id]
		steps, _ := stepsForm(d.script)["steps"].([]any)
		style, _ := d.project["style"].(map[string]any)
		styleName, _ := style["name"].(string)
		out.Items = append(out.Items, liveDocItem{ID: id, Name: d.name, Steps: len(steps), Version: d.version, CreatedAt: d.createdAt, UpdatedAt: d.updatedAt, StyleName: styleName, Source: d.source.clone()})
	}
	return out
}

func (l *liveScripts) listDocs(userID string) liveDocList {
	defer l.lockUser(userID)()
	return l.listLocked(userID)
}

func checkDocName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if utf8.RuneCountInString(name) > liveProjectMaxName {
		return "", badLive("name 最多 %d 字", liveProjectMaxName)
	}
	return name, nil
}

func docNotFound(id string) error {
	return liveFail(http.StatusNotFound, "project_not_found", "找不到專案 %s(id 不存在或不是你的):先用 live_list_projects 取得 id", id)
}

// notifyDocsLocked 通知這位使用者所有連線專案清單變了:顯示專案的連線收新的 script 快照(帶最新的專案清單),
// 選擇專案畫面(沒顯示專案)的連線收 docs 事件。呼叫時要持有這位使用者的鎖(lockUser)。
func (l *liveScripts) notifyDocsLocked(userID string) {
	u := l.userOf(userID)
	lib := l.libOf(userID)
	for _, d := range lib.items {
		if len(d.subs) > 0 {
			d.pushScript(d.snapshot(true))
		}
	}
	var list *liveDocList
	for sub := range u.conns {
		if sub.owner == nil {
			if list == nil {
				li := l.listLocked(userID)
				list = &li
			}
			sub.pushNote(liveNote{Event: "docs", Data: *list})
		}
	}
}

// createLocked 建立專案後的共同收尾:自動授權給所有存活的連線、通知、回傳 {id, items}。
func (l *liveScripts) createdLocked(userID string, d *liveDoc) liveDocCreated {
	l.grantAll(userID, d.id)
	l.notifyDocsLocked(userID)
	return liveDocCreated{ID: d.id, liveDocList: l.listLocked(userID)}
}

// createDoc 建立專案(不切換任何頁面)。inherit 為 true 時 from 是來源專案 id(複製它設定檔的 style、audience、brand)。
func (l *liveScripts) createDoc(userID, name string, inherit bool, from string) (liveDocCreated, error) {
	name, err := checkDocName(name)
	if err != nil {
		return liveDocCreated{}, err
	}
	if name == "" {
		name = liveDefaultDocName
	}
	defer l.lockUser(userID)()
	var src *liveDoc
	if inherit && from != "" {
		if src, err = l.docOf(userID, from); err != nil {
			return liveDocCreated{}, err
		}
	}
	lib := l.libOf(userID)
	if len(lib.order) >= liveDocMax {
		return liveDocCreated{}, badLive("專案最多 %d 個,先刪掉不用的", liveDocMax)
	}
	d := lib.add(lib.uniqueName(name, ""), true)
	if src != nil {
		p := map[string]any{}
		for _, k := range []string{"style", "audience", "brand"} {
			if v, ok := src.project[k]; ok {
				p[k] = v
			}
		}
		if len(p) > 0 {
			d.project = cloneJSON(p)
			d.projectVersion = 1
		}
	}
	d.markDirty(true)
	return l.createdLocked(userID, d), nil
}

func (l *liveScripts) findDoc(userID, id string) (*liveDoc, error) {
	return l.docOf(userID, id)
}

// readDoc 唯讀取得一個專案的腳本與素材(影片管理頁播放用)。
func (l *liveScripts) readDoc(userID, id string) (liveSnapshot, error) {
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveSnapshot{}, err
	}
	return d.snapshot(true), nil
}

func (l *liveScripts) renameDoc(userID, id, name string) (liveDocList, error) {
	name, err := checkDocName(name)
	if err != nil {
		return liveDocList{}, err
	}
	if name == "" {
		return liveDocList{}, badLive("要寫 name(專案名稱,最多 %d 字)", liveProjectMaxName)
	}
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveDocList{}, err
	}
	d.name = d.lib.uniqueName(name, id)
	d.updatedAt = time.Now()
	d.markDirty(true)
	l.notifyDocsLocked(userID)
	return l.listLocked(userID), nil
}

func (l *liveScripts) deleteDoc(userID, id string) (liveDocList, error) {
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveDocList{}, err
	}
	lib := d.lib
	idx := 0
	for i, x := range lib.order {
		if x == id {
			idx = i
		}
	}
	lib.order = append(lib.order[:idx:idx], lib.order[idx+1:]...)
	delete(lib.items, id)
	l.markGone(d)
	// 等著這個專案截圖的請求直接失敗,不要卡到逾時
	for _, ch := range d.captures {
		select {
		case ch <- liveCaptureResult{Error: "專案已刪除"}:
		default:
		}
	}
	if d.styleWake != nil {
		close(d.styleWake)
		d.styleWake = nil
	}
	// 正顯示這個專案的頁面變成沒有專案(頁面端看到 docs 事件就回選擇專案畫面)
	for sub := range d.subs {
		sub.owner = nil
	}
	d.subs = map[*liveSub]struct{}{}
	// 等著授權這個專案的請求直接拒絕
	u := l.userOf(userID)
	if req := u.pending[id]; req != nil {
		delete(u.pending, id)
		req.reason = "project_deleted"
		close(req.done)
		u.resolvedLocked(req)
	}
	l.notifyDocsLocked(userID)
	return l.listLocked(userID), nil
}

func writeLiveDocs(w http.ResponseWriter, list liveDocList, err error) {
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleLiveDocsList(w http.ResponseWriter, r *http.Request, user store.User) {
	writeLiveDocs(w, s.live.listDocs(user.ID), nil)
}

func (s *Server) handleLiveDocsCreate(w http.ResponseWriter, r *http.Request, user store.User) {
	var body struct {
		Name    string `json:"name"`
		Inherit bool   `json:"inherit"`
		// From 是 inherit 要複製設定檔的來源專案 id(選填;沒給就不沿用)
		From string `json:"from"`
	}
	if err := readLiveDocsBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	created, err := s.live.createDoc(user.ID, body.Name, body.Inherit, strings.TrimSpace(body.From))
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, created)
}

func (s *Server) handleLiveDocsGet(w http.ResponseWriter, r *http.Request, user store.User) {
	snap, err := s.live.readDoc(user.ID, r.PathValue("id"))
	writeLive(w, snap, err)
}

func (s *Server) handleLiveDocsRename(w http.ResponseWriter, r *http.Request, user store.User) {
	if err := s.liveAuthorize(r, user.ID, r.PathValue("id")); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	var body struct {
		Name string `json:"name"`
	}
	if err := readLiveDocsBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	list, err := s.live.renameDoc(user.ID, r.PathValue("id"), body.Name)
	writeLiveDocs(w, list, err)
}

func (s *Server) handleLiveDocsDelete(w http.ResponseWriter, r *http.Request, user store.User) {
	if err := s.liveAuthorize(r, user.ID, r.PathValue("id")); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	list, err := s.live.deleteDoc(user.ID, r.PathValue("id"))
	writeLiveDocs(w, list, err)
}

// readLiveDocsBody 讀 JSON 內容;沒有內容(空 body)當成 {}。
func readLiveDocsBody(w http.ResponseWriter, r *http.Request, v any) error {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 4<<10))
	if err != nil {
		return badLive("內容太大")
	}
	if len(strings.TrimSpace(string(b))) == 0 {
		return nil
	}
	if err := json.Unmarshal(b, v); err != nil {
		return badLive("不是正確的 JSON:%v", err)
	}
	return nil
}
