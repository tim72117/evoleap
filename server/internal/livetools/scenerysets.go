package livetools

import (
	"encoding/json"
	"fmt"
	"net/url"
	"slices"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
)

// 場景組(資料庫裡的佈景內容,引用寫 id@版本)的工具。後端:server/internal/api/scenerysets.go、livescript.go 的截圖;
// 內容規則在 scriptcheck.CheckSetDef,錯誤訊息會指到出錯的圖層或景物。

const scenerySetFormat = `場景組內容(definition):{"sky":"#rrggbb","ground":"#rrggbb 或 none","layers":[…],"props":[…],"objects":{…},"scatter":[…],"moods":{…},"anchors":{…},"walkable":{…}};sky、ground、layers、props 必填(可以是空陣列)。
- 舞台世界 1920×1080,x 往右、y 往下,地面線 y=900。顏色一律 #rrggbb。
- layers(背景層):{"id","depth","span":[x0,x1],"svg","repeat"?,"aspect"?,"moods"?,"sway"?:{"x","y","angle","period"}};svg 用世界座標照鏡頭在原位時看到的樣子畫(建議左右多畫,x 從 -800 到 2720);**背景層畫在地面色塊後面:y 約 560(地平線)以下會被地面蓋住(ground 是 none 才看得到),地上的東西(水池、花、石頭)要用 props**;depth 越大越遠(天上的雲約 19000、遠山 4000、樹叢 1500);repeat = 圖寬,左右無限接續;moods = 只在這些色調畫;aspect = landscape 或 portrait 只在那個方向畫。
- props(立在地上的景物):{"id","x","depth","svg","repeat"?,"aspect"?};svg 以底部中心為原點(往上畫是負的 y),放在 (x, 900);depth 0 = 演員那一層,越大越遠,負的在前面。
- 直式畫面只看得到 x 420–1500,往上多看到 y=-840 的天空。
- objects:{名稱:{"svg","width"?,"motion"?}}(只有這三個欄位);scatter:散佈規則(欄位同 live_set_scenery 的說明)。
- moods:{名稱:{"sky"?,"ground"?,"tint"?:[r,g,b]}}(day、dusk、night 內建,不用寫)。
- svg 只收畫圖元素與畫圖屬性(不收 script、style 元素、class、data-*、外部連結;url() 只能寫 url(#id),id 整組唯一);上限:整組 256 KB、單一 svg 32 KB、layers 40、props 40;一個屬性值最多 256 個左括號。`

// setView 是 GET /api/scenery-sets/{ref} 的回應。
type setView struct {
	ID         string          `json:"id"`
	Version    int             `json:"version"`
	Content    json.RawMessage `json:"content"`
	Visibility string          `json:"visibility"`
}

type setRow struct {
	ID            string `json:"id"`
	Title         string `json:"title"`
	Description   string `json:"description"`
	Visibility    string `json:"visibility"`
	LatestVersion int    `json:"latestVersion"`
	Mine          bool   `json:"mine"`
}

func (r setRow) ref() string { return r.ID + "@" + strconv.Itoa(r.LatestVersion) }

func listSets(c Client) ([]setRow, error) {
	var res struct {
		Sets []setRow `json:"sets"`
	}
	if err := c.Do("GET", "/api/scenery-sets", nil, &res); err != nil {
		return nil, explainError(err, "")
	}
	return res.Sets, nil
}

// resolveSetRef 把引用補成 id@版本:內建裸名固定第 1 版(和腳本一致),其他沒寫版本的取最新版。
func resolveSetRef(c Client, v any) (string, error) {
	ref, _ := v.(string)
	ref = strings.TrimSpace(ref)
	if ref == "" {
		return "", fmt.Errorf("要寫 ref(id@版本,或只寫 id 取最新版;用 scenery_list 查)")
	}
	if _, _, ok := scenespec.ParseRef(ref); ok {
		if !strings.Contains(ref, "@") {
			ref += "@1"
		}
		return ref, nil
	}
	sets, err := listSets(c)
	if err != nil {
		return "", err
	}
	for _, s := range sets {
		if s.ID == ref {
			return s.ref(), nil
		}
	}
	return "", fmt.Errorf("找不到場景組「%s」(用 scenery_list 查;引用寫 id@版本)", ref)
}

func getSetView(c Client, ref string) (setView, map[string]any, error) {
	var v setView
	if err := c.Do("GET", "/api/scenery-sets/"+url.PathEscape(ref), nil, &v); err != nil {
		return v, nil, explainError(err, "")
	}
	var content map[string]any
	if err := json.Unmarshal(v.Content, &content); err != nil {
		return v, nil, fmt.Errorf("場景組內容讀不懂:%v", err)
	}
	return v, content, nil
}

func asMaps(v any) []map[string]any {
	list, _ := v.([]any)
	var out []map[string]any
	for _, x := range list {
		if m, ok := x.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

// withoutSVG 回傳去掉 svg、改附 svgBytes 的複本。
func withoutSVG(m map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range m {
		if s, ok := v.(string); ok && k == "svg" {
			out["svgBytes"] = len(s)
			continue
		}
		out[k] = v
	}
	return out
}

func toJSON(v any) (string, error) {
	var b strings.Builder
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		return "", err
	}
	return strings.TrimSpace(b.String()), nil
}

func scenerySetSummary(content map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range content {
		switch k {
		case "layers", "props":
			list := []map[string]any{}
			for _, m := range asMaps(v) {
				list = append(list, withoutSVG(m))
			}
			out[k] = list
		case "objects":
			names := []string{}
			m, _ := v.(map[string]any)
			for name := range m {
				names = append(names, name)
			}
			slices.Sort(names)
			out[k] = names
		default:
			out[k] = v
		}
	}
	return out
}

func stringList(v any, name string) ([]string, error) {
	if v == nil {
		return nil, nil
	}
	list, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("%s 要是字串陣列", name)
	}
	var out []string
	for _, x := range list {
		s, ok := x.(string)
		if !ok {
			return nil, fmt.Errorf("%s 要是字串陣列", name)
		}
		out = append(out, s)
	}
	return out, nil
}

// savedSet 是建立、改版後的回應:只給引用與接下來要做什麼,不回整份內容。
func savedSet(v setView) (string, error) {
	ref := v.ID + "@" + strconv.Itoa(v.Version)
	return toJSON(map[string]any{"id": v.ID, "version": v.Version, "ref": ref, "visibility": v.Visibility,
		"next": `看畫面:scenery_preview {"project":…,"ref":"` + ref + `"};套到影片:live_set_scenery {"project":…,"set":{"set":"` + ref + `"}}`})
}

func scenerySetTools() []Tool {
	str := func(d string) map[string]any { return map[string]any{"type": "string", "description": d} }
	object := func(d string) map[string]any { return map[string]any{"type": "object", "description": d} }
	list := func(d, item string) map[string]any {
		return map[string]any{"type": "array", "description": d, "items": map[string]any{"type": item}}
	}
	schema := func(props map[string]any, required ...string) map[string]any {
		s := map[string]any{"type": "object", "properties": props}
		if len(required) > 0 {
			s["required"] = required
		}
		return s
	}
	meta := func(c Client, id any, body map[string]any) (string, error) {
		s, _ := id.(string)
		if s == "" {
			return "", fmt.Errorf("要寫 id(場景組 id,不含 @版本)")
		}
		return liveCall(c, "PATCH", "/api/scenery-sets/"+url.PathEscape(s), body)
	}
	return []Tool{
		{
			Name:        "scenery_list",
			Description: "列出舞台佈景的場景組(官方的和自己的私人組,不含封存):ref(id@最新版)、title、description、visibility。不需要 project。",
			InputSchema: schema(map[string]any{
				"scope": map[string]any{"type": "string", "enum": []string{"all", "mine", "official"}, "description": "預設 all;mine = 自己建的"},
				"query": str("只列 id、標題或說明含這段文字的"),
			}),
			Run: func(c Client, args map[string]any) (string, error) {
				scope, _ := args["scope"].(string)
				if scope != "" && scope != "all" && scope != "mine" && scope != "official" {
					return "", fmt.Errorf("scope 只能是 all、mine、official")
				}
				sets, err := listSets(c)
				if err != nil {
					return "", err
				}
				q, _ := args["query"].(string)
				q = strings.ToLower(strings.TrimSpace(q))
				out := []map[string]any{}
				for _, s := range sets {
					if scope == "mine" && !s.Mine || scope == "official" && s.Visibility != "official" {
						continue
					}
					if q != "" && !strings.Contains(strings.ToLower(s.ID+"\n"+s.Title+"\n"+s.Description), q) {
						continue
					}
					out = append(out, map[string]any{"ref": s.ref(), "title": s.Title, "description": s.Description, "visibility": s.Visibility, "mine": s.Mine})
				}
				return toJSON(map[string]any{"sets": out})
			},
		},
		{
			Name:        "scenery_get",
			Description: "讀一組場景組。part:summary(預設,圖層與景物的 id、深度、svg 大小,不含 svg)、layers(只讀 ids 指定的圖層、景物、物件,含 svg)、full(整份)。要當範本或修改前先讀 summary,再用 layers 讀需要的幾個。",
			InputSchema: schema(map[string]any{
				"ref":  str("id@版本;只寫 id 取最新版(內建裸名是第 1 版)"),
				"part": map[string]any{"type": "string", "enum": []string{"summary", "layers", "full"}},
				"ids":  list("part=layers 時要讀的 id(layers、props 的 id 或物件名稱)", "string"),
			}, "ref"),
			Run: func(c Client, args map[string]any) (string, error) {
				ref, err := resolveSetRef(c, args["ref"])
				if err != nil {
					return "", err
				}
				part, _ := args["part"].(string)
				ids, err := stringList(args["ids"], "ids")
				if err != nil {
					return "", err
				}
				if part == "layers" && len(ids) == 0 {
					return "", fmt.Errorf("part=layers 要寫 ids(先用 part=summary 看有哪些)")
				}
				v, content, err := getSetView(c, ref)
				if err != nil {
					return "", err
				}
				out := map[string]any{"ref": ref, "visibility": v.Visibility}
				switch part {
				case "", "summary":
					out["summary"] = scenerySetSummary(content)
				case "full":
					out["definition"] = content
				case "layers":
					found := map[string]bool{}
					for _, field := range []string{"layers", "props"} {
						picked := []map[string]any{}
						for _, m := range asMaps(content[field]) {
							if id, _ := m["id"].(string); slices.Contains(ids, id) {
								picked = append(picked, m)
								found[id] = true
							}
						}
						out[field] = picked
					}
					objects, _ := content["objects"].(map[string]any)
					picked := map[string]any{}
					for _, id := range ids {
						if o, ok := objects[id]; ok {
							picked[id] = o
							found[id] = true
						}
					}
					out["objects"] = picked
					for _, id := range ids {
						if !found[id] {
							return "", fmt.Errorf("%s 沒有「%s」(用 part=summary 看有哪些)", ref, id)
						}
					}
				default:
					return "", fmt.Errorf("part 只能是 summary、layers、full")
				}
				return toJSON(out)
			},
		},
		{
			Name:        "scenery_create",
			Description: "建立一組自己的私人場景組(第 1 版)。definition(整份內容)和 from(複製現有的一組,例如 \"park\",之後用 scenery_update 改)擇一。回傳 ref(id@1)。先 scenery_get 看一組內建的當範本比較快。\n" + scenerySetFormat,
			InputSchema: schema(map[string]any{
				"title":       str("名稱(最多 100 字)"),
				"description": str("說明(最多 500 字)"),
				"definition":  object("場景組內容,格式見工具說明"),
				"from":        str("要複製的場景組 ref"),
			}, "title"),
			Run: func(c Client, args map[string]any) (string, error) {
				def, hasDef := args["definition"]
				from, _ := args["from"].(string)
				if hasDef == (from != "") {
					return "", fmt.Errorf("definition 和 from 要給其中一個")
				}
				if from != "" {
					ref, err := resolveSetRef(c, from)
					if err != nil {
						return "", err
					}
					v, _, err := getSetView(c, ref)
					if err != nil {
						return "", err
					}
					def = v.Content
				} else if _, ok := def.(map[string]any); !ok {
					return "", fmt.Errorf("definition 要是物件")
				}
				var v setView
				if err := c.Do("POST", "/api/scenery-sets", map[string]any{"title": args["title"], "description": args["description"], "content": def}, &v); err != nil {
					return "", explainError(err, "")
				}
				return savedSet(v)
			},
		},
		{
			Name:        "scenery_update",
			Description: "局部修改場景組,加一個新版本(舊版本不變,已引用舊版的腳本不受影響)。只送要改的:layers、props 依 id 合併(只寫要改的欄位;值 null 刪掉該欄位;{\"id\":…,\"remove\":true} 刪掉整層;新的 id 接在最後,陣列後面的同深度蓋在上面);objects 依名稱合併;scatter 整個取代;set 放其他欄位(sky、ground、moods、anchors、walkable)。base_version 要是目前最新版。回傳新的 ref。格式見 scenery_create。內建場景組不能改(用 scenery_create 的 from 複製一份)。",
			InputSchema: schema(map[string]any{
				"id":           str("場景組 id(不含 @版本)"),
				"base_version": map[string]any{"type": "integer", "minimum": 1, "description": "你讀到的最新版本"},
				"set":          object("sky、ground、moods、anchors、walkable"),
				"layers":       list("要改的圖層(每項帶 id)", "object"),
				"props":        list("要改的景物(每項帶 id)", "object"),
				"objects":      object("要改的物件:{名稱:{…}},值 null 刪掉"),
				"scatter":      list("整個取代散佈規則", "object"),
			}, "id", "base_version"),
			Run: func(c Client, args map[string]any) (string, error) {
				id, _ := args["id"].(string)
				if id == "" || strings.Contains(id, "@") {
					return "", fmt.Errorf("id 要寫場景組 id(不含 @版本)")
				}
				base, err := intArg(args, "base_version")
				if err != nil {
					return "", err
				}
				patch := map[string]any{}
				if v, has := args["set"]; has {
					m, ok := v.(map[string]any)
					if !ok {
						return "", fmt.Errorf("set 要是物件")
					}
					for k, x := range m {
						if !slices.Contains([]string{"sky", "ground", "moods", "anchors", "walkable"}, k) {
							return "", fmt.Errorf("set 只收 sky、ground、moods、anchors、walkable(%s 用同名的參數)", k)
						}
						patch[k] = x
					}
				}
				for _, k := range []string{"layers", "props", "objects", "scatter"} {
					if v, has := args[k]; has {
						patch[k] = v
					}
				}
				if len(patch) == 0 {
					return "", fmt.Errorf("要給 set、layers、props、objects、scatter 至少一個")
				}
				var v setView
				if err := c.Do("POST", "/api/scenery-sets/"+url.PathEscape(id)+"/versions", map[string]any{"baseVersion": base, "patch": patch}, &v); err != nil {
					return "", explainError(err, "")
				}
				return savedSet(v)
			},
		},
		{
			Name:        "scenery_archive",
			Description: "封存場景組(清單不再出現、不能再改;已經引用它的腳本照常播放),或 archived:false 解除封存。",
			InputSchema: schema(map[string]any{
				"id":       str("場景組 id(不含 @版本)"),
				"archived": map[string]any{"type": "boolean", "description": "預設 true"},
			}, "id"),
			Run: func(c Client, args map[string]any) (string, error) {
				archived := true
				if v, has := args["archived"]; has {
					b, ok := v.(bool)
					if !ok {
						return "", fmt.Errorf("archived 要是 true 或 false")
					}
					archived = b
				}
				return meta(c, args["id"], map[string]any{"archived": archived})
			},
		},
		{
			Name:        "scenery_set_visibility",
			Description: "(管理員)把場景組設成 official:所有人可用,已發布的課程才能引用。改成 official 之後不能改回 private,務必先問使用者。",
			InputSchema: schema(map[string]any{
				"id":         str("場景組 id(不含 @版本)"),
				"visibility": map[string]any{"type": "string", "enum": []string{"official"}},
			}, "id", "visibility"),
			Run: func(c Client, args map[string]any) (string, error) {
				return meta(c, args["id"], map[string]any{"visibility": args["visibility"]})
			},
		},
	}
}

// sceneryPreviewTool 要 project(經 withProject):畫面由編輯器頁面畫,不碰使用者的腳本。
func sceneryPreviewTool() Tool {
	strs := func(d string) map[string]any {
		return map[string]any{"type": "array", "description": d, "items": map[string]any{"type": "string"}}
	}
	return Tool{
		Name:        "scenery_preview",
		Description: "看一組場景組畫起來的樣子:編輯器頁面(要開著並顯示該專案)離屏畫出「色調 × 橫直式」的對照圖(不套淡化與模糊,標出圖層與景物 id、地面線),不動使用者的腳本。建立或修改場景組後用它檢查。",
		InputSchema: map[string]any{"type": "object", "required": []string{"ref"}, "properties": map[string]any{
			"ref":     map[string]any{"type": "string", "description": "id@版本;只寫 id 取最新版"},
			"moods":   strs("要畫的色調,最多 6 個;省略 = day、dusk、night 加上場景組自己的"),
			"aspects": strs("landscape、portrait;省略兩個都畫"),
			"at_ms":   map[string]any{"type": "number", "minimum": 0, "description": "動畫時間(毫秒,看搖擺與飄落),預設 0"},
		}},
		Image: true,
		Run: func(c Client, args map[string]any) (string, error) {
			ref, err := resolveSetRef(c, args["ref"])
			if err != nil {
				return "", err
			}
			req := map[string]any{"ref": ref}
			for _, k := range []string{"moods", "aspects"} {
				v, err := stringList(args[k], k)
				if err != nil {
					return "", err
				}
				if len(v) > 0 {
					req[k] = v
				}
			}
			body := map[string]any{"scenery": req}
			if v, ok := args["at_ms"].(float64); ok {
				body["at"] = v
			}
			return liveCall(c, "POST", "/api/live-script/capture", body)
		},
	}
}
