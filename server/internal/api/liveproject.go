package api

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"time"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/store"
)

// 專案檔:放在即時腳本「旁邊」的製作設定(風格、對象、品牌、備註),不是播放內容。
// 不屬於腳本、不受 live_set_script 整份取代影響;隨專案存進資料庫,每個專案一份。
//
//	GET   /api/live-project              {"version":n,"project":{...}}
//	PUT   /api/live-project              整份取代 {"project": {...}}
//	PATCH /api/live-project              頂層欄位淺合併 {"set": {...}},值為 null 的欄位刪除
//
// 寫入成功後推一則 SSE(event: script):內容是目前腳本版本的完整 snapshot,腳本版本不變,只有 project 與 projectVersion 更新。

const (
	liveProjectMaxBytes  = 64 << 10
	liveProjectMaxNotes  = 4000
	liveProjectMaxName   = 60
	liveProjectMaxLocale = 20
	liveProjectMaxAsset  = 64
	liveProjectMaxColors = 8
)

var liveProjectColor = regexp.MustCompile(`^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$`)

// projectObj 取出物件欄位,並檢查沒有白名單以外的欄位。
func projectObj(name string, v any, allowed ...string) (map[string]any, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return nil, badLive("project.%s 要是物件", name)
	}
	for k := range m {
		found := false
		for _, a := range allowed {
			if k == a {
				found = true
				break
			}
		}
		if !found {
			return nil, badLive("project.%s 不認得欄位 %s(可用:%v)", name, k, allowed)
		}
	}
	return m, nil
}

func projectStr(path string, v any, max int) (string, error) {
	s, ok := v.(string)
	if !ok {
		return "", badLive("project.%s 要是字串", path)
	}
	if utf8.RuneCountInString(s) > max {
		return "", badLive("project.%s 最多 %d 字", path, max)
	}
	return s, nil
}

func projectEnum(path string, v any, options ...string) error {
	s, ok := v.(string)
	if ok {
		for _, o := range options {
			if s == o {
				return nil
			}
		}
	}
	return badLive("project.%s 只能是 %v", path, options)
}

func projectBool(path string, v any) error {
	if _, ok := v.(bool); !ok {
		return badLive("project.%s 要是 true 或 false", path)
	}
	return nil
}

// checkProjectStyle 驗證 style:{id, name?, guide?, palette?}。
func checkProjectStyle(v any) error {
	m, err := projectObj("style", v, "id", "name", "guide", "palette")
	if err != nil {
		return err
	}
	id, ok := m["id"].(string)
	if !ok || !liveStyleID.MatchString(id) {
		return badLive("project.style.id 要 1~40 字,只能用英數與 _ -")
	}
	if x, ok := m["name"]; ok {
		if _, err := projectStr("style.name", x, liveProjectMaxName); err != nil {
			return err
		}
	}
	if x, ok := m["guide"]; ok {
		if _, err := projectStr("style.guide", x, liveStyleMaxGuide); err != nil {
			return err
		}
	}
	if x, ok := m["palette"]; ok {
		arr, ok := x.([]any)
		if !ok {
			return badLive("project.style.palette 要是字串陣列")
		}
		if len(arr) > liveProjectMaxColors {
			return badLive("project.style.palette 最多 %d 個顏色", liveProjectMaxColors)
		}
		for _, c := range arr {
			s, ok := c.(string)
			if !ok || !liveProjectColor.MatchString(s) {
				return badLive("project.style.palette 的每個顏色要是 #rgb 或 #rrggbb")
			}
		}
	}
	return nil
}

// checkLiveProject 驗證整份專案檔:頂層欄位白名單、各欄位格式、序列化後不超過 64KB。
func checkLiveProject(p map[string]any) error {
	for k, v := range p {
		switch k {
		case "schema":
			if n, ok := v.(float64); !ok || n != 1 {
				return badLive("project.schema 只能是 1")
			}
		case "style":
			if err := checkProjectStyle(v); err != nil {
				return err
			}
		case "audience":
			m, err := projectObj("audience", v, "level", "age", "locale")
			if err != nil {
				return err
			}
			if x, ok := m["level"]; ok {
				if err := projectEnum("audience.level", x, "beginner", "intermediate", "advanced"); err != nil {
					return err
				}
			}
			if x, ok := m["age"]; ok {
				if err := projectEnum("audience.age", x, "kids", "teen", "adult", "senior"); err != nil {
					return err
				}
			}
			if x, ok := m["locale"]; ok {
				if _, err := projectStr("audience.locale", x, liveProjectMaxLocale); err != nil {
					return err
				}
			}
		case "brand":
			m, err := projectObj("brand", v, "logoAsset", "watermark", "intro", "outro")
			if err != nil {
				return err
			}
			if x, ok := m["logoAsset"]; ok && x != nil {
				if _, err := projectStr("brand.logoAsset", x, liveProjectMaxAsset); err != nil {
					return err
				}
			}
			for _, f := range []string{"watermark", "intro", "outro"} {
				if x, ok := m[f]; ok {
					if err := projectBool("brand."+f, x); err != nil {
						return err
					}
				}
			}
		case "notes":
			if _, err := projectStr("notes", v, liveProjectMaxNotes); err != nil {
				return err
			}
		default:
			return badLive("project 不認得欄位 %s(可用:schema、style、audience、brand、notes)", k)
		}
	}
	b, _ := json.Marshal(p)
	if len(b) > liveProjectMaxBytes {
		return badLive("專案檔太大(上限 %d KB)", liveProjectMaxBytes>>10)
	}
	return nil
}

// projectSnapshot 回專案檔的複本;沒有內容時是空物件(不是 nil)。
func (d *liveDoc) projectSnapshot() map[string]any {
	if len(d.project) == 0 {
		return map[string]any{}
	}
	return cloneJSON(d.project)
}

// commitProject 驗證後換掉專案檔、版本 +1,並推給訂閱的頁面(腳本版本不變)。呼叫時要持有這位使用者的鎖(lockUser)。
func (d *liveDoc) commitProject(next map[string]any) error {
	if err := checkLiveProject(next); err != nil {
		return err
	}
	d.project = next
	d.projectVersion++
	d.updatedAt = time.Now()
	d.markDirty(false)
	d.pushScript(d.snapshot(true))
	return nil
}

// updateProject 在鎖裡改專案檔;change 拿到目前的複本,回傳新的整份。
func (l *liveScripts) updateProject(userID, pid string, change func(cur map[string]any) (map[string]any, error)) (int, map[string]any, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return 0, nil, err
	}
	next, err := change(d.projectSnapshot())
	if err != nil {
		return 0, nil, err
	}
	if next == nil {
		next = map[string]any{}
	}
	if err := d.commitProject(next); err != nil {
		return 0, nil, err
	}
	return d.projectVersion, d.projectSnapshot(), nil
}

func (l *liveScripts) getProject(userID, pid string) (int, map[string]any, error) {
	defer l.lockUser(userID)()
	d, err := l.docOf(userID, pid)
	if err != nil {
		return 0, nil, err
	}
	return d.projectVersion, d.projectSnapshot(), nil
}

func writeLiveProject(w http.ResponseWriter, version int, project map[string]any, err error) {
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": version, "project": project})
}

// handleLiveProjectGet:GET /api/live-project。
func (s *Server) handleLiveProjectGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	v, p, err := s.live.getProject(user.ID, pid)
	writeLiveProject(w, v, p, err)
}

// handleLiveProjectPut:PUT /api/live-project {"project": {...}} 整份取代。
func (s *Server) handleLiveProjectPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Project map[string]any `json:"project"`
	}
	if err := readLiveBodyMax(w, r, &body, liveProjectMaxBytes+(4<<10)); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Project == nil {
		writeLive(w, liveSnapshot{}, badLive("要寫 project(整份專案檔,物件)"))
		return
	}
	v, p, err := s.live.updateProject(user.ID, pid, func(map[string]any) (map[string]any, error) { return body.Project, nil })
	writeLiveProject(w, v, p, err)
}

// handleLiveProjectPatch:PATCH /api/live-project {"set": {...}} 頂層欄位淺合併,null 刪除該欄位。
func (s *Server) handleLiveProjectPatch(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Set map[string]any `json:"set"`
	}
	if err := readLiveBodyMax(w, r, &body, liveProjectMaxBytes+(4<<10)); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if body.Set == nil {
		writeLive(w, liveSnapshot{}, badLive("要寫 set(要改的頂層欄位,物件)"))
		return
	}
	v, p, err := s.live.updateProject(user.ID, pid, func(cur map[string]any) (map[string]any, error) {
		keys := make([]string, 0, len(body.Set))
		for k := range body.Set {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			if body.Set[k] == nil {
				delete(cur, k)
			} else {
				cur[k] = body.Set[k]
			}
		}
		return cur, nil
	})
	writeLiveProject(w, v, p, err)
}
