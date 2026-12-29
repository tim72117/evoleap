package api

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"reflect"
	"sort"
	"strconv"

	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本的「場景」局部讀寫(ISS-38 的場景子項)。
//
// 場景寫在有 demo 的互動點(checkpoint 步驟)上:scenes[] 每一項有 id、title、from、to(demo 項目 id)、
// interact、initial…,範圍是 from 項目到 to 項目(含)。「一個場景的腳本」= 場景設定 + 範圍內的 demo 項目。
// 定位:互動點用它的 id(沒有 id 就寫第幾步,從 1 算起),場景用場景 id。
// 讀取回內容雜湊(hash);回寫可帶 hash,場景在讀取後被改過就拒絕(409 scene_conflict),避免互相蓋掉。
// 找不到互動點或場景回 404 not_found;指到的步驟不是互動點、內容不合規則回 400。
//
// 場景有兩種存放位置(回應的 storage 欄位):
//   - "top":腳本最上層 scenes[](通用場景),from/to 指向某個步驟 demo 裡的項目 id(全腳本不可重複),from、to 要在同一個步驟。
//   - "step":舊格式,寫在互動點步驟底下的 scenes[]。
//
// 頂層場景的 id 全腳本唯一,舊格式場景的 id 只要求在同一個互動點內不重複(複製互動點會產生同 id 的場景),
// 所以只靠場景 id 就能定位(/scenes/by-id/{scene})——除非同 id 出現在多處(400,要帶互動點)。
// 舊路徑 /scenes/{互動點}/{場景} 仍可用:互動點底下有這個場景就用它;沒有就依場景 id 找(互動點省略、不符都沒關係),
// 場景 id 也找不到才依互動點回對應的 404/400。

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

const (
	storageTop  = "top"
	storageStep = "step"
)

// sceneLoc 是場景在整份腳本裡的位置:場景設定本身、它範圍所在的步驟(demo 在那一步)、範圍 [lo, hi]。
type sceneLoc struct {
	storage string
	step    map[string]any
	stepNo  int
	scene   map[string]any
	idx     int // 場景在它所屬陣列(頂層 scenes 或步驟 scenes)裡的位置
	lo, hi  int
}

func hasSceneID(list []any, id string) bool {
	for _, s := range list {
		if m, ok := s.(map[string]any); ok {
			if sid, _ := m["id"].(string); sid == id {
				return true
			}
		}
	}
	return false
}

// ownerStep 回傳包含該 demo 項目 id 的步驟索引(找不到 -1)。
// 同一個 id 出現在多個步驟時不猜,回錯誤並列出步驟(從 1 算起)。
func ownerStep(steps []any, itemID string) (int, error) {
	if itemID == "" {
		return -1, nil
	}
	found := -1
	var all []int
	for i, s := range steps {
		if m, ok := s.(map[string]any); ok && demoIndex(demoItems(m), itemID) >= 0 {
			if found < 0 {
				found = i
			}
			all = append(all, i+1)
		}
	}
	if len(all) > 1 {
		return -1, badLive("demo 項目 id「%s」同時出現在第 %v 步,無法判斷是哪一個,先把重複的 id 改掉", itemID, all)
	}
	return found, nil
}

// sceneIDExists:整份腳本(頂層與每個步驟底下)有沒有這個場景 id。
func sceneIDExists(script map[string]any, id string) bool {
	top, _ := script["scenes"].([]any)
	if hasSceneID(top, id) {
		return true
	}
	steps, _ := script["steps"].([]any)
	for _, s := range steps {
		if m, ok := s.(map[string]any); ok && hasSceneID(sceneList(m), id) {
			return true
		}
	}
	return false
}

func stepSceneLoc(step map[string]any, no int, id string) (*sceneLoc, error) {
	idx, lo, hi, err := findScene(step, id)
	if err != nil {
		return nil, err
	}
	sc, _ := sceneList(step)[idx].(map[string]any)
	return &sceneLoc{storage: storageStep, step: step, stepNo: no, scene: sc, idx: idx, lo: lo, hi: hi}, nil
}

// locateScene 依場景 id 在整份腳本找場景(頂層優先檢查、再看各步驟底下;兩邊都有同 id 回 400)。
// ref 是互動點 id 或步驟編號,可為空:場景找得到就忽略它;找不到時 ref 有給就回對應的互動點錯誤。
func locateScene(script map[string]any, ref, id string) (*sceneLoc, error) {
	steps, _ := script["steps"].([]any)
	// 舊格式的場景 id 只要求在互動點內不重複(複製互動點會產生同 id 的場景):ref 指到的互動點底下有這個 id 就用它
	if ref != "" {
		if step, no, err := findCheckpoint(steps, ref); err == nil && hasSceneID(sceneList(step), id) {
			return stepSceneLoc(step, no, id)
		}
	}
	var found []*sceneLoc
	top, _ := script["scenes"].([]any)
	for i, x := range top {
		m, ok := x.(map[string]any)
		if !ok {
			continue
		}
		if sid, _ := m["id"].(string); sid != id {
			continue
		}
		from, _ := m["from"].(string)
		to, _ := m["to"].(string)
		fi, err := ownerStep(steps, from)
		if err != nil {
			return nil, err
		}
		ti, err := ownerStep(steps, to)
		if err != nil {
			return nil, err
		}
		if fi < 0 || ti < 0 {
			return nil, badLive("頂層場景「%s」的 from=%q 或 to=%q 不是任何 demo 項目 id,先用整份腳本修好", id, from, to)
		}
		if fi != ti {
			return nil, badLive("頂層場景「%s」跨了第 %d 步與第 %d 步:from、to 必須在同一個步驟的 demo 裡", id, fi+1, ti+1)
		}
		step := steps[fi].(map[string]any)
		items := demoItems(step)
		lo, hi := demoIndex(items, from), demoIndex(items, to)
		if lo > hi {
			return nil, badLive("頂層場景「%s」的 from 在 to 後面,先用整份腳本修好", id)
		}
		found = append(found, &sceneLoc{storage: storageTop, step: step, stepNo: fi + 1, scene: m, idx: i, lo: lo, hi: hi})
	}
	for i, s := range steps {
		step, ok := s.(map[string]any)
		if !ok || !hasSceneID(sceneList(step), id) {
			continue
		}
		l, err := stepSceneLoc(step, i+1, id)
		if err != nil {
			return nil, err
		}
		found = append(found, l)
	}
	switch len(found) {
	case 1:
		return found[0], nil
	case 0:
		if ref != "" {
			if _, _, err := findCheckpoint(steps, ref); err != nil {
				return nil, err
			}
			return nil, liveFail(http.StatusNotFound, "not_found", "這個互動點沒有場景「%s」", id)
		}
		return nil, liveFail(http.StatusNotFound, "not_found", "找不到場景「%s」(用 live_list_scenes 看有哪些場景)", id)
	}
	return nil, badLive("場景 id「%s」在整份腳本裡不只一個(例如複製過互動點),請帶 checkpoint 指定是哪個互動點的", id)
}

// sceneView 是讀一個場景的回應:設定、範圍內的 demo 項目、雜湊、存放位置(storage:top 頂層 / step 互動點底下)。
func sceneView(l *sceneLoc) map[string]any {
	demo := append([]any{}, demoItems(l.step)[l.lo:l.hi+1]...)
	cp, _ := l.step["id"].(string)
	return map[string]any{
		"checkpoint": cp,
		"step":       l.stepNo,
		"storage":    l.storage,
		"scene":      l.scene,
		"demo":       demo,
		"hash":       sceneHash(l.scene, demo),
	}
}

// sceneOutline 是整份腳本的場景大綱(steps 是 Normalize 後的:頂層場景已分配回所屬步驟):
// 每個有場景的互動點、每個場景一行,row.storage 標示存放位置(topIDs 內的是頂層場景)。
func sceneOutline(steps []any, topIDs map[string]bool) []any {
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
			id, _ := m["id"].(string)
			storage := storageStep
			if topIDs[id] {
				storage = storageTop
			}
			row := map[string]any{"id": m["id"], "title": m["title"], "from": m["from"], "to": m["to"], "interact": m["interact"] == true, "storage": storage}
			if id != "" {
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

// demoOutside 是「範圍外」的 demo 項目,用來檢查新項目 id 不重複。
// 頂層場景的 demo id 全腳本不可重複,所以含其他步驟的全部項目;舊格式只看同一步驟。
// skipLo ≤ skipHi 時略過 host 步驟裡 [skipLo, skipHi] 這段(要被取代的範圍)。
func demoOutside(script map[string]any, host map[string]any, skipLo, skipHi int, wholeScript bool) []any {
	var out []any
	add := func(step map[string]any) {
		for i, it := range demoItems(step) {
			if step == nil || (i >= skipLo && i <= skipHi && sameStep(step, host)) {
				continue
			}
			out = append(out, it)
		}
	}
	if !wholeScript {
		add(host)
		return out
	}
	steps, _ := script["steps"].([]any)
	for _, s := range steps {
		if m, ok := s.(map[string]any); ok {
			add(m)
		}
	}
	return out
}

func sameStep(a, b map[string]any) bool {
	return fmt.Sprintf("%p", a) == fmt.Sprintf("%p", b)
}

// setScene 回寫一個場景:meta 合併進場景設定(值 null 刪欄位;id、from、to 不能由這裡改),
// demo 有給就整段取代範圍內的項目,並把 from/to 改成新的第一項與最後一項(頂層與舊格式規則相同)。hash 有給就先比對。
func setScene(script map[string]any, l *sceneLoc, hash string, meta map[string]any, demo []any, hasDemo bool) error {
	items := demoItems(l.step)
	if hash != "" && hash != sceneHash(l.scene, append([]any{}, items[l.lo:l.hi+1]...)) {
		return liveFail(http.StatusConflict, "scene_conflict", "場景「%v」在你讀取之後被改過了(hash 不符),請重新讀取再改", l.scene["id"])
	}
	for k, v := range meta {
		switch k {
		case "id", "from", "to":
			return badLive("scene 不能改 %s(id 是定位用的,from/to 由 demo 決定)", k)
		}
		if v == nil {
			delete(l.scene, k)
		} else {
			l.scene[k] = v
		}
	}
	if !hasDemo {
		return nil
	}
	outside := demoOutside(script, l.step, l.lo, l.hi, l.storage == storageTop)
	if err := checkDemoItems(demo, outside); err != nil {
		return err
	}
	next := append(append(append([]any{}, items[:l.lo]...), demo...), items[l.hi+1:]...)
	l.step["demo"] = next
	l.scene["from"] = demo[0].(map[string]any)["id"]
	l.scene["to"] = demo[len(demo)-1].(map[string]any)["id"]
	return nil
}

// addReq 是新增場景的請求。沒給 checkpoint(或 storage=top)= 新增為頂層場景,需要 from+to(已存在的 demo 項目 id)或 demo(新項目);
// 只給 checkpoint(沒有 from/to/demo)且沒指定 storage = 舊用法:空場景掛在那個互動點底下;
// checkpoint 搭配 demo = 頂層場景,新項目放在那個互動點。
type addReq struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	Interact   bool   `json:"interact"`
	After      string `json:"after"`
	Checkpoint string `json:"checkpoint"`
	Storage    string `json:"storage"`
	From       string `json:"from"`
	To         string `json:"to"`
	Demo       *[]any `json:"demo"`
	// 以下只給章節格式
	Chapter string         `json:"chapter"`
	Before  string         `json:"before"`
	Index   *int           `json:"index"`
	Content *[]any         `json:"content"`
	Initial []any          `json:"initial"`
	Entry   map[string]any `json:"entry"`
	Trigger string         `json:"trigger"`
	// 章節格式:場景走位
	Blocking map[string]any `json:"blocking"`
}

func (q addReq) newScene(from, to string) map[string]any {
	scene := map[string]any{"id": q.ID, "from": from, "to": to, "initial": []any{}}
	if q.Title != "" {
		scene["title"] = q.Title
	}
	if q.Interact {
		scene["interact"] = true
	}
	return scene
}

func addScene(script map[string]any, q addReq) error {
	if q.ID == "" {
		return badLive("要寫新場景的 id")
	}
	storage := q.Storage
	if storage == "" {
		storage = storageTop
		if q.Checkpoint != "" && q.From == "" && q.To == "" && q.Demo == nil {
			storage = storageStep
		}
	}
	steps, _ := script["steps"].([]any)
	switch storage {
	case storageStep:
		if q.Checkpoint == "" {
			return badLive("storage=step(掛在互動點底下)要寫 checkpoint")
		}
		if q.From != "" || q.To != "" || q.Demo != nil {
			return badLive("掛在互動點底下的場景是先建空場景,內容之後用 live_set_scene 填;要直接指定 from/to 或 demo,請改成頂層場景(storage=top)")
		}
		step, _, err := findCheckpoint(steps, q.Checkpoint)
		if err != nil {
			return err
		}
		top, _ := script["scenes"].([]any)
		if hasSceneID(sceneList(step), q.ID) || hasSceneID(top, q.ID) {
			return badLive("場景 id「%s」已經有了", q.ID)
		}
		return addStepScene(step, q)
	case storageTop:
		return addTopScene(script, steps, q)
	}
	return badLive("storage 只能是 top 或 step")
}

// addStepScene 在互動點步驟底下新增一個空場景:一個沒內容的 demo 項目(只有 id)加一筆場景設定(initial 寫 [],表示確認開場不用額外動作)。
// after 有給就接在那個場景後面,沒給就放最後。
func addStepScene(step map[string]any, q addReq) error {
	id := q.ID
	scenes := sceneList(step)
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
	scene := q.newScene(itemID, itemID)
	demoAt, sceneAt := len(items), len(scenes)
	if q.After != "" {
		i, _, hi, err := findScene(step, q.After)
		if err != nil {
			return badLive("after:%v", err) // after 是請求裡的參數,指不到就是請求不對(400)
		}
		demoAt, sceneAt = hi+1, i+1
	}
	step["demo"] = append(append(append([]any{}, items[:demoAt]...), item), items[demoAt:]...)
	step["scenes"] = append(append(append([]any{}, scenes[:sceneAt]...), scene), scenes[sceneAt:]...)
	return nil
}

// addTopScene 新增頂層場景:from+to 指向已存在的 demo 項目,或帶 demo(新項目,放進 checkpoint / after 場景 / 最後一個有 demo 的步驟)。
func addTopScene(script map[string]any, steps []any, q addReq) error {
	if sceneIDExists(script, q.ID) {
		return badLive("場景 id「%s」已經有了(頂層場景的 id 全腳本唯一)", q.ID)
	}
	if top, has := script["scenes"]; has {
		if _, ok := top.([]any); !ok {
			return badLive("頂層 scenes 必須是陣列")
		}
	}
	topList, _ := script["scenes"].([]any)
	// after 必須是頂層場景,決定場景插入位置
	sceneAt := len(topList)
	var afterLoc *sceneLoc
	if q.After != "" {
		l, err := locateScene(script, "", q.After)
		if err != nil {
			return badLive("after:%v", err)
		}
		if l.storage != storageTop {
			return badLive("after:場景「%s」在互動點底下,不是頂層場景,頂層新場景不能接在它後面", q.After)
		}
		afterLoc, sceneAt = l, l.idx+1
	}
	var scene map[string]any
	switch {
	case q.Demo != nil:
		if q.From != "" || q.To != "" {
			return badLive("demo(新項目)與 from/to(已存在的項目)擇一")
		}
		demo := *q.Demo
		var host map[string]any
		switch {
		case q.Checkpoint != "":
			h, _, err := findCheckpoint(steps, q.Checkpoint)
			if err != nil {
				return err
			}
			host = h
		case afterLoc != nil:
			host = afterLoc.step
		default:
			for i := len(steps) - 1; i >= 0; i-- {
				if m, ok := steps[i].(map[string]any); ok && len(demoItems(m)) > 0 {
					host = m
					break
				}
			}
			if host == nil {
				return badLive("腳本裡沒有可放 demo 的互動點:用 checkpoint 指定要放在哪個互動點(它的 demo 可以是空的)")
			}
		}
		if err := checkDemoItems(demo, demoOutside(script, host, 0, -1, true)); err != nil {
			return err
		}
		items := demoItems(host)
		at := len(items)
		if afterLoc != nil && sameStep(afterLoc.step, host) {
			at = afterLoc.hi + 1
		}
		if len(items) == 0 {
			if first := demo[0].(map[string]any); first["segment"] == nil {
				first["segment"] = q.ID // 第一項一定要寫 segment
			}
		}
		host["demo"] = append(append(append([]any{}, items[:at]...), demo...), items[at:]...)
		scene = q.newScene(demo[0].(map[string]any)["id"].(string), demo[len(demo)-1].(map[string]any)["id"].(string))
	case q.From != "" && q.To != "":
		fi, err := ownerStep(steps, q.From)
		if err != nil {
			return err
		}
		ti, err := ownerStep(steps, q.To)
		if err != nil {
			return err
		}
		if fi < 0 || ti < 0 {
			return badLive("from=%q 或 to=%q 不是任何 demo 項目 id(沒有的項目請改用 demo 帶新項目)", q.From, q.To)
		}
		if fi != ti {
			return badLive("from、to 必須在同一個步驟的 demo 裡(現在分別在第 %d 步與第 %d 步)", fi+1, ti+1)
		}
		items := demoItems(steps[fi].(map[string]any))
		if demoIndex(items, q.From) > demoIndex(items, q.To) {
			return badLive("from 要在 to 的前面(或同一項)")
		}
		scene = q.newScene(q.From, q.To)
	default:
		return badLive("頂層場景要寫 from 和 to(已存在的 demo 項目 id),或寫 demo(新項目);要掛在互動點底下請寫 checkpoint")
	}
	script["scenes"] = append(append(append([]any{}, topList[:sceneAt]...), scene), topList[sceneAt:]...)
	return nil
}

func (s *Server) handleLiveSceneList(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	outline, err := outlineOf(snap.Script)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	resp := map[string]any{"version": snap.Version, "checkpoints": outline}
	if ch := scriptscene.ChapterOutline(snap.Script); ch != nil {
		resp["chapters"] = ch
	}
	writeJSON(w, http.StatusOK, resp)
}

// outlineOf 是整份腳本的場景大綱(Normalize 後,頂層場景標 storage=top)。
func outlineOf(script map[string]any) ([]any, error) {
	norm, err := scriptscene.Normalize(script)
	if err != nil {
		return nil, badLive("%v", err)
	}
	topIDs := map[string]bool{}
	top, _ := script["scenes"].([]any)
	for _, x := range top {
		if m, ok := x.(map[string]any); ok {
			if id, _ := m["id"].(string); id != "" {
				topIDs[id] = true
			}
		}
	}
	steps, _ := norm["steps"].([]any)
	return sceneOutline(steps, topIDs), nil
}

func (s *Server) handleLiveSceneGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	l, err := locateScene(stepsForm(snap.Script), r.PathValue("checkpoint"), r.PathValue("scene"))
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	view := sceneView(l)
	view["version"] = snap.Version
	writeJSON(w, http.StatusOK, view)
}

func (s *Server) handleLiveScenePut(w http.ResponseWriter, r *http.Request, user store.User) {
	_, ok := s.liveGate(w, r, user, true, false)
	if !ok {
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
	ref, id := r.PathValue("checkpoint"), r.PathValue("scene")
	var before map[string]any
	s.writeSceneExtra(w, r, user, ref, id, func(script map[string]any) error {
		l, err := locateScene(script, ref, id)
		if err != nil {
			return err
		}
		var demo []any
		if body.Demo != nil {
			demo = *body.Demo
		}
		before = cloneJSON(map[string]any{"scene": l.scene, "demo": append([]any{}, demoItems(l.step)[l.lo:l.hi+1]...)})
		return setScene(script, l, body.Hash, body.Scene, demo, body.Demo != nil)
	}, func(view map[string]any) {
		view["changed"] = changedSummary(before, view)
	})
}

// changedSummary 比對改前改後:changed.scene_fields = 值有變的場景欄位名、demo_count = 項目數 前→後、
// demo_text_items = narration/say/ms 有變(含新增或刪除)的 demo 項目 id。
func changedSummary(before map[string]any, view map[string]any) map[string]any {
	bScene, _ := before["scene"].(map[string]any)
	aScene, _ := view["scene"].(map[string]any)
	fields := []string{}
	seen := map[string]bool{}
	for _, m := range []map[string]any{bScene, aScene} {
		for k := range m {
			if seen[k] {
				continue
			}
			seen[k] = true
			if !reflect.DeepEqual(cloneAny(bScene[k]), cloneAny(aScene[k])) {
				fields = append(fields, k)
			}
		}
	}
	sort.Strings(fields)
	bDemo, _ := before["demo"].([]any)
	aDemo, _ := view["demo"].([]any)
	index := func(items []any) (map[string]map[string]any, []string) {
		m := map[string]map[string]any{}
		var order []string
		for _, it := range items {
			if x, ok := it.(map[string]any); ok {
				if id, _ := x["id"].(string); id != "" {
					m[id] = x
					order = append(order, id)
				}
			}
		}
		return m, order
	}
	bi, bo := index(bDemo)
	ai, ao := index(aDemo)
	textItems := []string{}
	for _, id := range append(append([]string{}, bo...), ao...) {
		if slicesContain(textItems, id) {
			continue
		}
		for _, k := range []string{"narration", "say", "ms"} {
			if !reflect.DeepEqual(cloneAny(bi[id][k]), cloneAny(ai[id][k])) {
				textItems = append(textItems, id)
				break
			}
		}
	}
	return map[string]any{
		"scene_fields":    fields,
		"demo_count":      map[string]any{"before": len(bDemo), "after": len(aDemo)},
		"demo_text_items": textItems,
	}
}

func cloneAny(v any) any {
	b, _ := json.Marshal(v)
	var out any
	_ = json.Unmarshal(b, &out)
	return out
}

func slicesContain(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

// handleLiveSceneAdd 同時服務 POST /scenes(頂層場景)與 POST /scenes/{checkpoint}(舊路徑:路徑的互動點就是 checkpoint)。
func (s *Server) handleLiveSceneAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var q addReq
	if err := readLiveBody(w, r, &q); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	if cp := r.PathValue("checkpoint"); cp != "" {
		q.Checkpoint = cp
	}
	if scriptscene.HasChapters(s.liveScript(user.ID, pid)) {
		snap, err := s.live.updateNative(user.ID, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
			return sc, addChapterScene(sc, q)
		})
		s.replyScene(w, snap, err, "", q.ID, func(view map[string]any) { view["chapters"] = scriptscene.ChapterOutline(snap.Script) })
		return
	}
	if q.Chapter != "" || q.Content != nil {
		writeLive(w, liveSnapshot{}, badLive("chapter、content 只給章節格式的腳本"))
		return
	}
	s.writeScene(w, r, user, q.Checkpoint, q.ID, func(script map[string]any) error {
		return addScene(script, q)
	})
}

// writeScene 在整份腳本上套用 change,成功後回這個場景改完的樣子(不回整份腳本)。
func (s *Server) writeScene(w http.ResponseWriter, r *http.Request, user store.User, ref, sceneID string, change func(script map[string]any) error) {
	s.writeSceneExtra(w, r, user, ref, sceneID, change, nil)
}

// writeSceneExtra 同 writeScene,成功後可在回應(view)上多加欄位。
func (s *Server) writeSceneExtra(w http.ResponseWriter, r *http.Request, user store.User, ref, sceneID string, change func(script map[string]any) error, extra func(view map[string]any)) {
	snap, err := s.live.updateChecked(user.ID, projectOf(r), skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		if err := change(sc); err != nil {
			return nil, err
		}
		return sc, nil
	})
	s.replyScene(w, snap, err, ref, sceneID, extra)
}

// replyScene 回這個場景改完的樣子(寫入失敗回錯誤)。
func (s *Server) replyScene(w http.ResponseWriter, snap liveSnapshot, err error, ref, sceneID string, extra func(view map[string]any)) {
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	l, err := locateScene(stepsForm(snap.Script), ref, sceneID)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	view := sceneView(l)
	view["version"] = snap.Version
	view["check"] = snap.Check
	if extra != nil {
		extra(view)
	}
	writeJSON(w, http.StatusOK, view)
}

// sceneRefKeys:這些欄位的字串值若等於場景 id,就算是引用(提問、跳場景之類)。
var sceneRefKeys = map[string]bool{"asksOn": true, "aiSend": true, "scene": true, "goto": true}

type sceneRef struct {
	Path string `json:"path"`
	Key  string `json:"key"`
}

// findSceneRefs 掃整份腳本,回報欄位名在 sceneRefKeys 內、值(字串或字串陣列的元素)等於場景 id 的位置。
func findSceneRefs(script map[string]any, id string) []sceneRef {
	out := []sceneRef{}
	var walk func(v any, path, key string)
	walk = func(v any, path, key string) {
		switch x := v.(type) {
		case string:
			if x == id && sceneRefKeys[key] {
				out = append(out, sceneRef{Path: path, Key: key})
			}
		case []any:
			for i, e := range x {
				walk(e, fmt.Sprintf("%s[%d]", path, i), key)
			}
		case map[string]any:
			keys := make([]string, 0, len(x))
			for k := range x {
				keys = append(keys, k)
			}
			sort.Strings(keys)
			for _, k := range keys {
				p := k
				if path != "" {
					p = path + "." + k
				}
				walk(x[k], p, k)
			}
		}
	}
	walk(script, "", "")
	return out
}

// removeScene 刪一個場景。預設只刪場景定義;withDemo 時連範圍內的 demo 項目一起刪(別的場景範圍內也有的不刪),
// 刪完同一步驟的 demo 不能變空。回傳實際刪掉的 demo 項目 id。
func removeScene(script map[string]any, l *sceneLoc, hash string, withDemo bool) ([]string, error) {
	items := demoItems(l.step)
	if hash != "" && hash != sceneHash(l.scene, append([]any{}, items[l.lo:l.hi+1]...)) {
		return nil, liveFail(http.StatusConflict, "scene_conflict", "場景「%v」在你讀取之後被改過了(hash 不符),請重新讀取再改", l.scene["id"])
	}
	// 從所屬陣列拿掉場景定義
	if l.storage == storageTop {
		list, _ := script["scenes"].([]any)
		next := append(append([]any{}, list[:l.idx]...), list[l.idx+1:]...)
		if len(next) == 0 {
			delete(script, "scenes")
		} else {
			script["scenes"] = next
		}
	} else {
		list := sceneList(l.step)
		next := append(append([]any{}, list[:l.idx]...), list[l.idx+1:]...)
		if len(next) == 0 {
			delete(l.step, "scenes")
		} else {
			l.step["scenes"] = next
		}
	}
	removed := []string{}
	if !withDemo {
		return removed, nil
	}
	// 其他場景(頂層與這個步驟底下)在這個步驟裡的範圍要保留
	protected := map[int]bool{}
	protect := func(list []any) {
		for _, x := range list {
			m, ok := x.(map[string]any)
			if !ok {
				continue
			}
			from, _ := m["from"].(string)
			to, _ := m["to"].(string)
			lo, hi := demoIndex(items, from), demoIndex(items, to)
			if lo < 0 || hi < 0 || lo > hi {
				continue
			}
			for i := lo; i <= hi; i++ {
				protected[i] = true
			}
		}
	}
	top, _ := script["scenes"].([]any)
	protect(top)
	protect(sceneList(l.step))
	next := []any{}
	for i, it := range items {
		if i >= l.lo && i <= l.hi && !protected[i] {
			if m, ok := it.(map[string]any); ok {
				if id, _ := m["id"].(string); id != "" {
					removed = append(removed, id)
				}
			}
			continue
		}
		next = append(next, it)
	}
	if len(next) == 0 {
		return nil, badLive("刪掉場景「%v」的 demo 項目後,第 %d 步的 demo 會變成空的(步驟至少要留一個 demo 項目);請改成 demo:false 只刪場景定義", l.scene["id"], l.stepNo)
	}
	l.step["demo"] = next
	return removed, nil
}

// collectAiSend 收集一個值裡所有 aiSend 欄位的字串(字串或字串陣列)。
func collectAiSend(v any, out *[]string) {
	switch x := v.(type) {
	case []any:
		for _, e := range x {
			collectAiSend(e, out)
		}
	case map[string]any:
		for k, e := range x {
			if k == "aiSend" {
				switch a := e.(type) {
				case string:
					*out = append(*out, a)
				case []any:
					for _, y := range a {
						if str, ok := y.(string); ok {
							*out = append(*out, str)
						}
					}
				}
				continue
			}
			collectAiSend(e, out)
		}
	}
}

// cleanupAsks 是 live_remove_scene 的 cleanup:場景已刪完後,清掉孤兒提問的定義與 asksOn 殘留。
// 孤兒提問 = id 等於被刪場景 id,或被刪 demo 項目 aiSend 過、且現在整份腳本已沒有別處 aiSend 指向它。
// 另外被刪場景 id 出現在 asksOn 也一併移除。不動其他提問與任何旁白。
// 回傳 cleaned:{asks:[刪掉的提問 id], asksOn:[被移除的 asksOn 元素位置(清理前的陣列索引)]}。
func cleanupAsks(script map[string]any, sceneID string, removedItems []any) map[string]any {
	cands := []string{sceneID}
	for _, it := range removedItems {
		collectAiSend(it, &cands)
	}
	stillSent := map[string]bool{}
	var sent []string
	collectAiSend(script, &sent)
	for _, id := range sent {
		stillSent[id] = true
	}
	orphan := map[string]bool{sceneID: true}
	for _, id := range cands {
		if !stillSent[id] {
			orphan[id] = true
		}
	}
	// asksOn 要移除的 = 孤兒提問 + 被刪場景 id
	// 1) 刪提問定義
	asksDone := []string{}
	cast, _ := script["cast"].(map[string]any)
	actors := make([]string, 0, len(cast))
	for k := range cast {
		actors = append(actors, k)
	}
	sort.Strings(actors)
	seen := map[string]bool{}
	for _, name := range actors {
		a, _ := cast[name].(map[string]any)
		props, _ := a["props"].(map[string]any)
		asks, _ := props["asks"].(map[string]any)
		for id := range orphan {
			if _, ok := asks[id]; ok {
				delete(asks, id)
				if !seen[id] {
					seen[id] = true
					asksDone = append(asksDone, id)
				}
			}
		}
	}
	sort.Strings(asksDone)
	// 2) 掃所有 asksOn 移除
	paths := []string{}
	var walk func(v any, path string)
	walk = func(v any, path string) {
		switch x := v.(type) {
		case []any:
			for i, e := range x {
				walk(e, fmt.Sprintf("%s[%d]", path, i))
			}
		case map[string]any:
			keys := make([]string, 0, len(x))
			for k := range x {
				keys = append(keys, k)
			}
			sort.Strings(keys)
			for _, k := range keys {
				p := k
				if path != "" {
					p = path + "." + k
				}
				if arr, ok := x[k].([]any); ok && k == "asksOn" {
					keep := []any{}
					for i, e := range arr {
						if str, ok := e.(string); ok && orphan[str] {
							paths = append(paths, fmt.Sprintf("%s[%d]", p, i))
							continue
						}
						keep = append(keep, e)
					}
					if len(keep) == len(arr) {
						continue
					}
					if len(keep) == 0 {
						delete(x, k)
					} else {
						x[k] = keep
					}
					continue
				}
				walk(x[k], p)
			}
		}
	}
	walk(script, "")
	return map[string]any{"asks": asksDone, "asksOn": paths}
}

// handleLiveSceneRemove:DELETE /api/live-script/scenes/{scene}(也接 /by-id/{scene}、/{checkpoint}/{scene});
// hash、checkpoint、demo、cleanup 可放 query 或 JSON body(query 優先)。
func (s *Server) handleLiveSceneRemove(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Hash       string `json:"hash"`
		Checkpoint string `json:"checkpoint"`
		Demo       bool   `json:"demo"`
		Cleanup    bool   `json:"cleanup"`
	}
	if b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, liveScriptMaxBytes)); err != nil {
		writeLive(w, liveSnapshot{}, badLive("內容太大"))
		return
	} else if b = bytes.TrimSpace(b); len(b) > 0 {
		if err := json.Unmarshal(b, &body); err != nil {
			writeLive(w, liveSnapshot{}, badLive("不是正確的 JSON:%v", err))
			return
		}
	}
	q := r.URL.Query()
	if v := q.Get("cleanup"); v != "" {
		b, err := strconv.ParseBool(v)
		if err != nil {
			writeLive(w, liveSnapshot{}, badLive("cleanup 要寫 true 或 false"))
			return
		}
		body.Cleanup = b
	}
	if v := q.Get("hash"); v != "" {
		body.Hash = v
	}
	ref := body.Checkpoint
	if v := q.Get("checkpoint"); v != "" {
		ref = v
	}
	if v := r.PathValue("checkpoint"); v != "" {
		ref = v
	}
	if v := q.Get("demo"); v != "" {
		b, err := strconv.ParseBool(v)
		if err != nil {
			writeLive(w, liveSnapshot{}, badLive("demo 要寫 true 或 false"))
			return
		}
		body.Demo = b
	}
	id := r.PathValue("scene")
	skip := skipCheckQuery(r)
	var demoRemoved []string
	var refs []sceneRef
	var cleaned map[string]any
	chaptered := scriptscene.HasChapters(s.liveScript(user.ID, pid))
	update := s.live.updateChecked
	if chaptered {
		update = s.live.updateNative
	}
	snap, err := update(user.ID, pid, skip, func(script map[string]any) (map[string]any, error) {
		if chaptered {
			l, err := locateScene(stepsForm(script), "", id)
			if err != nil {
				return nil, err
			}
			items := demoItems(l.step)
			if body.Hash != "" && body.Hash != sceneHash(l.scene, append([]any{}, items[l.lo:l.hi+1]...)) {
				return nil, liveFail(http.StatusConflict, "scene_conflict", "場景「%s」在你讀取之後被改過了(hash 不符),請重新讀取再改", id)
			}
			removedItems, err := scriptscene.RemoveScene(script, id, body.Demo)
			if err != nil {
				return nil, chapterErr(err)
			}
			demoRemoved = []string{}
			for _, it := range removedItems {
				demoRemoved = append(demoRemoved, itemID(it))
			}
			if body.Cleanup {
				cleaned = cleanupAsks(script, id, removedItems)
			}
			refs = findSceneRefs(script, id)
			return script, nil
		}
		l, err := locateScene(script, ref, id)
		if err != nil {
			return nil, err
		}
		before := map[string]any{}
		for _, it := range demoItems(l.step) {
			if m, ok := it.(map[string]any); ok {
				if iid, _ := m["id"].(string); iid != "" {
					before[iid] = it
				}
			}
		}
		demoRemoved, err = removeScene(script, l, body.Hash, body.Demo)
		if err != nil {
			return nil, err
		}
		if body.Cleanup {
			removedItems := []any{}
			for _, iid := range demoRemoved {
				removedItems = append(removedItems, before[iid])
			}
			cleaned = cleanupAsks(script, id, removedItems)
		}
		refs = findSceneRefs(script, id)
		return script, nil
	})
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	outline, err := outlineOf(snap.Script)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	resp := map[string]any{
		"version":     snap.Version,
		"checkpoints": outline,
		"removed":     map[string]any{"scene": id, "demoRemoved": demoRemoved},
		"references":  refs,
		"check":       snap.Check,
	}
	if cleaned != nil {
		resp["cleaned"] = cleaned
	}
	writeJSON(w, http.StatusOK, resp)
}
