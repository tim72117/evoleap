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
// 每位管理員有一個專案庫(liveLib,工作副本在記憶體、存進資料庫),其中一個是「目前開啟的專案」;liveScripts.userOf(userID).cur 永遠指向它,
// 所以既有的 /api/live-script、/api/live-project 與 MCP 工具都作用在目前專案。
// 注意:單數的 /api/live-project 是「目前專案的設定檔」;這裡的複數 /api/live-projects 是專案本身的管理。
//
//	GET    /api/live-projects              {"current":"<id>","items":[{id,name,steps,version,createdAt,updatedAt,styleName}]}(依建立順序)
//	POST   /api/live-projects              {"name"?,"inherit"?} 建立並切換成新專案(空白腳本);inherit=true 複製目前專案設定檔的 style、audience、brand
//	POST   /api/live-projects/{id}/open    切換目前專案
//	PATCH  /api/live-projects/{id}         {"name"} 改名
//	DELETE /api/live-projects/{id}         刪除(只剩一個時 400;刪目前專案會切到相鄰的)
//
// 切換時 SSE 訂閱整批搬到新專案,並推完整 snapshot;建立、改名、刪除也會對目前專案的訂閱者推一則(版本不變)。

const (
	liveDefaultDocName = "未命名影片"
	liveDocMax         = 20
)

// liveLib 是一位使用者的專案庫。
type liveLib struct {
	order   []string
	items   map[string]*liveDoc
	current string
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
	Current string        `json:"current"`
	Items   []liveDocItem `json:"items"`
}

// add 在庫裡新增一個專案(不改 current)。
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
	l.doc(userID)
	lib := l.userOf(userID).lib
	out := liveDocList{Current: lib.current, Items: make([]liveDocItem, 0, len(lib.order))}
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
	return liveFail(http.StatusNotFound, "not_found", "找不到專案 %s", id)
}

// switchLocked 把目前專案換成 target:訂閱整批搬過去,再推完整 snapshot。呼叫時要持有這位使用者的鎖(lockUser)。
func (l *liveScripts) switchLocked(userID string, target *liveDoc) {
	old := l.doc(userID)
	if old != target {
		for sub := range old.subs {
			sub.owner = target
			target.subs[sub] = struct{}{}
		}
		old.subs = map[*liveSub]struct{}{}
		l.userOf(userID).cur = target
		target.lib.current = target.id
		l.markCurrent(target.lib, target.id)
	}
	target.pushScript(target.snapshot(true))
}

func (l *liveScripts) createDoc(userID, name string, inherit bool) (liveDocList, error) {
	name, err := checkDocName(name)
	if err != nil {
		return liveDocList{}, err
	}
	if name == "" {
		name = liveDefaultDocName
	}
	defer l.lockUser(userID)()
	cur := l.doc(userID)
	lib := cur.lib
	if len(lib.order) >= liveDocMax {
		return liveDocList{}, badLive("專案最多 %d 個,先刪掉不用的", liveDocMax)
	}
	d := lib.add(lib.uniqueName(name, ""), true)
	if inherit {
		p := map[string]any{}
		for _, k := range []string{"style", "audience", "brand"} {
			if v, ok := cur.project[k]; ok {
				p[k] = v
			}
		}
		if len(p) > 0 {
			d.project = cloneJSON(p)
			d.projectVersion = 1
		}
	}
	d.markDirty(true)
	l.switchLocked(userID, d)
	return l.listLocked(userID), nil
}

func (l *liveScripts) findDoc(userID, id string) (*liveDoc, error) {
	l.doc(userID)
	d := l.userOf(userID).lib.items[id]
	if d == nil {
		return nil, docNotFound(id)
	}
	return d, nil
}

// readDoc 唯讀取得一個專案的腳本與素材(影片管理頁播放用),不改變目前開啟的專案。
func (l *liveScripts) readDoc(userID, id string) (liveSnapshot, error) {
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveSnapshot{}, err
	}
	return d.snapshot(true), nil
}

func (l *liveScripts) openDoc(userID, id string) (liveDocList, error) {
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveDocList{}, err
	}
	l.switchLocked(userID, d)
	return l.listLocked(userID), nil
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
	cur := l.userOf(userID).cur
	cur.pushScript(cur.snapshot(true))
	return l.listLocked(userID), nil
}

func (l *liveScripts) deleteDoc(userID, id string) (liveDocList, error) {
	defer l.lockUser(userID)()
	d, err := l.findDoc(userID, id)
	if err != nil {
		return liveDocList{}, err
	}
	lib := d.lib
	if len(lib.order) <= 1 {
		return liveDocList{}, badLive("只剩一個專案,不能刪除")
	}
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
	if l.userOf(userID).cur == d {
		next := idx
		if next >= len(lib.order) {
			next = len(lib.order) - 1
		}
		l.switchLocked(userID, lib.items[lib.order[next]])
	} else {
		cur := l.userOf(userID).cur
		cur.pushScript(cur.snapshot(true))
	}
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
	}
	if err := readLiveDocsBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	list, err := s.live.createDoc(user.ID, body.Name, body.Inherit)
	writeLiveDocs(w, list, err)
}

func (s *Server) handleLiveDocsGet(w http.ResponseWriter, r *http.Request, user store.User) {
	snap, err := s.live.readDoc(user.ID, r.PathValue("id"))
	writeLive(w, snap, err)
}

func (s *Server) handleLiveDocsOpen(w http.ResponseWriter, r *http.Request, user store.User) {
	list, err := s.live.openDoc(user.ID, r.PathValue("id"))
	writeLiveDocs(w, list, err)
}

func (s *Server) handleLiveDocsRename(w http.ResponseWriter, r *http.Request, user store.User) {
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
