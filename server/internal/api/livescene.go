package api

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本的「場景」局部讀寫(ISS-38 的場景子項)。
//
// 場景寫在有 demo 的互動點(checkpoint 步驟)上:scenes[] 每一項有 id、title、from、to(demo 項目 id)、
// interact、initial…,範圍是 from 項目到 to 項目(含)。「一個場景的腳本」= 場景設定 + 範圍內的 demo 項目。
// 定位:互動點用它的 id(沒有 id 就寫第幾步,從 1 算起),場景用場景 id。
// 讀取回內容雜湊(hash);回寫可帶 hash,場景在讀取後被改過就拒絕(409 scene_conflict),避免互相蓋掉。
// 找不到互動點或場景回 404 not_found;指到的步驟不是互動點、內容不合規則回 400。

// findCheckpoint 依 id(優先)或步驟編號(1 起算)找有 demo 的互動點,回傳步驟本身與編號。
func findCheckpoint(steps []any, ref string) (map[string]any, int, error) {
	for i, s := range steps {
		if m, ok := s.(map[string]any); ok {
			if id, _ := m["id"].(string); id != "" && id == ref {
				return m, i + 1, nil
			}
		}
	}
	if n, err := strconv.Atoi(ref); err == nil && n >= 1 && n <= len(steps) {
		if m, ok := steps[n-1].(map[string]any); ok {
			if _, has := m["checkpoint"]; has {
				return m, n, nil
			}
		}
		return nil, 0, badLive("第 %d 步不是互動點(checkpoint)", n)
	}
	return nil, 0, liveFail(http.StatusNotFound, "not_found", "找不到互動點「%s」(寫互動點的 id,或第幾步)", ref)
}

func demoItems(step map[string]any) []any {
	d, _ := step["demo"].([]any)
	return d
}

func sceneList(step map[string]any) []any {
	d, _ := step["scenes"].([]any)
	return d
}

func demoIndex(items []any, id string) int {
	for i, it := range items {
		if m, ok := it.(map[string]any); ok {
			if s, _ := m["id"].(string); s == id {
				return i
			}
		}
	}
	return -1
}

// findScene 回傳場景在 scenes 裡的索引,以及它範圍在 demo 裡的 [lo, hi]。
func findScene(step map[string]any, sceneID string) (idx, lo, hi int, err error) {
	scenes := sceneList(step)
	items := demoItems(step)
	for i, s := range scenes {
		m, ok := s.(map[string]any)
		if !ok {
			continue
		}
		if id, _ := m["id"].(string); id != sceneID {
			continue
		}
		from, _ := m["from"].(string)
		to, _ := m["to"].(string)
		lo, hi = demoIndex(items, from), demoIndex(items, to)
		if lo < 0 || hi < 0 || lo > hi {
			return 0, 0, 0, badLive("場景「%s」的範圍 from=%q to=%q 指不到 demo 項目,先用整份腳本修好", sceneID, from, to)
		}
		return i, lo, hi, nil
	}
	return 0, 0, 0, liveFail(http.StatusNotFound, "not_found", "這個互動點沒有場景「%s」", sceneID)
}

func sceneHash(scene map[string]any, demo []any) string {
	b, _ := json.Marshal(map[string]any{"scene": scene, "demo": demo}) // map 的鍵 json 會排序,雜湊穩定
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])[:12]
}

// sceneView 是讀一個場景的回應:設定、範圍內的 demo 項目、雜湊。
func sceneView(step map[string]any, stepNo int, sceneID string) (map[string]any, error) {
	idx, lo, hi, err := findScene(step, sceneID)
	if err != nil {
		return nil, err
	}
	scene, _ := sceneList(step)[idx].(map[string]any)
	demo := append([]any{}, demoItems(step)[lo:hi+1]...)
	cp, _ := step["id"].(string)
	return map[string]any{
		"checkpoint": cp,
		"step":       stepNo,
		"scene":      scene,
		"demo":       demo,
		"hash":       sceneHash(scene, demo),
	}, nil
}

// sceneOutline 是整份腳本的場景大綱:每個有場景的互動點、每個場景一行。
func sceneOutline(steps []any) []any {
	out := []any{}
	for i, s := range steps {
		step, ok := s.(map[string]any)
		if !ok || len(sceneList(step)) == 0 && len(demoItems(step)) == 0 {
			continue
		}
		cp, _ := step["id"].(string)
		scenes := []any{}
		for _, sc := range sceneList(step) {
			m, _ := sc.(map[string]any)
			row := map[string]any{"id": m["id"], "title": m["title"], "from": m["from"], "to": m["to"], "interact": m["interact"] == true}
			if id, _ := m["id"].(string); id != "" {
				if _, lo, hi, err := findScene(step, id); err == nil {
					row["demo_count"] = hi - lo + 1
				}
			}
			_, hasInitial := m["initial"]
			row["has_initial"] = hasInitial
			scenes = append(scenes, row)
		}
		out = append(out, map[string]any{"step": i + 1, "checkpoint": cp, "title": step["checkpoint"], "demo_count": len(demoItems(step)), "scenes": scenes})
	}
	return out
}

// checkDemoItems 檢查要寫進場景的 demo 項目:至少一項、都是物件、id 是字串且不和範圍外的項目重複。
func checkDemoItems(items []any, outside []any) error {
	if len(items) == 0 {
		return badLive("demo 至少要有一項(場景的範圍靠它)")
	}
	seen := map[string]bool{}
	for _, it := range outside {
		if m, ok := it.(map[string]any); ok {
			if id, _ := m["id"].(string); id != "" {
				seen[id] = true
			}
		}
	}
	for i, it := range items {
		m, ok := it.(map[string]any)
		if !ok {
			return badLive("demo 第 %d 項要是物件", i+1)
		}
		id, _ := m["id"].(string)
		if id == "" {
			return badLive("demo 第 %d 項要寫 id", i+1)
		}
		if seen[id] {
			return badLive("demo 項目 id「%s」重複", id)
		}
		seen[id] = true
	}
	return nil
}

// setScene 回寫一個場景:meta 合併進場景設定(值 null 刪欄位;id、from、to 不能由這裡改),
// demo 有給就整段取代範圍內的項目,並把 from/to 改成新的第一項與最後一項。hash 有給就先比對。
func setScene(step map[string]any, sceneID, hash string, meta map[string]any, demo []any, hasDemo bool) error {
	idx, lo, hi, err := findScene(step, sceneID)
	if err != nil {
		return err
	}
	scene, _ := sceneList(step)[idx].(map[string]any)
	items := demoItems(step)
	if hash != "" && hash != sceneHash(scene, append([]any{}, items[lo:hi+1]...)) {
		return liveFail(http.StatusConflict, "scene_conflict", "場景「%s」在你讀取之後被改過了(hash 不符),請重新讀取再改", sceneID)
	}
	for k, v := range meta {
		switch k {
		case "id", "from", "to":
			return badLive("scene 不能改 %s(id 是定位用的,from/to 由 demo 決定)", k)
		}
		if v == nil {
			delete(scene, k)
		} else {
			scene[k] = v
		}
	}
	if !hasDemo {
		return nil
	}
	outside := append(append([]any{}, items[:lo]...), items[hi+1:]...)
	if err := checkDemoItems(demo, outside); err != nil {
		return err
	}
	next := append(append(append([]any{}, items[:lo]...), demo...), items[hi+1:]...)
	step["demo"] = next
	scene["from"] = demo[0].(map[string]any)["id"]
	scene["to"] = demo[len(demo)-1].(map[string]any)["id"]
	return nil
}

// addScene 新增一個空場景:一個沒內容的 demo 項目(只有 id)加一筆場景設定(initial 寫 [],表示確認開場不用額外動作)。
// after 有給就接在那個場景後面,沒給就放最後。
func addScene(step map[string]any, id, title string, interact bool, after string) error {
	if id == "" {
		return badLive("要寫新場景的 id")
	}
	scenes := sceneList(step)
	for _, s := range scenes {
		if m, ok := s.(map[string]any); ok {
			if sid, _ := m["id"].(string); sid == id {
				return badLive("場景 id「%s」已經有了", id)
			}
		}
	}
	items := demoItems(step)
	// 新 demo 項目 id:<場景 id>-1,撞名就往上加
	itemID := id + "-1"
	for n := 2; demoIndex(items, itemID) >= 0; n++ {
		itemID = id + "-" + strconv.Itoa(n)
	}
	item := map[string]any{"id": itemID}
	if len(items) == 0 {
		item["segment"] = id // 第一項一定要寫 segment
	}
	scene := map[string]any{"id": id, "from": itemID, "to": itemID, "initial": []any{}}
	if title != "" {
		scene["title"] = title
	}
	if interact {
		scene["interact"] = true
	}
	demoAt, sceneAt := len(items), len(scenes)
	if after != "" {
		i, _, hi, err := findScene(step, after)
		if err != nil {
			return badLive("after:%v", err) // after 是請求裡的參數,指不到就是請求不對(400)
		}
		demoAt, sceneAt = hi+1, i+1
	}
	step["demo"] = append(append(append([]any{}, items[:demoAt]...), item), items[demoAt:]...)
	step["scenes"] = append(append(append([]any{}, scenes[:sceneAt]...), scene), scenes[sceneAt:]...)
	return nil
}

func (s *Server) handleLiveSceneList(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	snap := s.live.get(user.ID)
	steps, _ := snap.Script["steps"].([]any)
	writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "checkpoints": sceneOutline(steps)})
}

func (s *Server) handleLiveSceneGet(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	snap := s.live.get(user.ID)
	steps, _ := snap.Script["steps"].([]any)
	step, no, err := findCheckpoint(steps, r.PathValue("checkpoint"))
	var view map[string]any
	if err == nil {
		view, err = sceneView(step, no, r.PathValue("scene"))
	}
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	view["version"] = snap.Version
	writeJSON(w, http.StatusOK, view)
}

func (s *Server) handleLiveScenePut(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	var body struct {
		Scene map[string]any `json:"scene"`
		Demo  *[]any         `json:"demo"`
		Hash  string         `json:"hash"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if len(body.Scene) == 0 && body.Demo == nil {
		writeLive(w, liveSnapshot{}, badLive("要寫 scene(場景設定的欄位)或 demo(這個場景的項目)至少一個"))
		return
	}
	s.writeScene(w, user, r.PathValue("checkpoint"), r.PathValue("scene"), func(step map[string]any) error {
		var demo []any
		if body.Demo != nil {
			demo = *body.Demo
		}
		return setScene(step, r.PathValue("scene"), body.Hash, body.Scene, demo, body.Demo != nil)
	})
}

func (s *Server) handleLiveSceneAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	if !s.requireLivePage(w, user) {
		return
	}
	var body struct {
		ID       string `json:"id"`
		Title    string `json:"title"`
		Interact bool   `json:"interact"`
		After    string `json:"after"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	s.writeScene(w, user, r.PathValue("checkpoint"), body.ID, func(step map[string]any) error {
		return addScene(step, body.ID, body.Title, body.Interact, body.After)
	})
}

// writeScene 在互動點上套用 change,成功後回這個場景改完的樣子(不回整份腳本)。
func (s *Server) writeScene(w http.ResponseWriter, user store.User, ref, sceneID string, change func(step map[string]any) error) {
	snap, err := s.live.update(user.ID, func(sc map[string]any) (map[string]any, error) {
		steps, _ := sc["steps"].([]any)
		step, _, err := findCheckpoint(steps, ref)
		if err != nil {
			return nil, err
		}
		if err := change(step); err != nil {
			return nil, err
		}
		return sc, nil
	})
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	steps, _ := snap.Script["steps"].([]any)
	step, no, _ := findCheckpoint(steps, ref)
	view, err := sceneView(step, no, sceneID)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	view["version"] = snap.Version
	writeJSON(w, http.StatusOK, view)
}
