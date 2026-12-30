package livetools

import (
	"fmt"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
)

// 舞台佈景(腳本頂層 scenery)的工具。後端:server/internal/api/livescenery.go;場景組等常數來自 scenespec。

const sceneryStepNote = `- 步驟中換景/換氛圍:{"scenery": {部分覆寫}, "ms": 800}。深度合併到目前的佈景(陣列整個取代、null 刪鍵),ms 是交叉淡化長度(預設 800);沒寫頂層 scenery 時第一次要寫得完整(例 {"scenery": {"set": "park"}});{"scenery": false} 關掉佈景(之後的換景從空白寫起)。翻頁時換景加 "mid": true:{"scenery": {…}, "mid": true} 接下一步(例如 {"go": …}),自己不佔時間,到下一步的中點直接換、不淡化(ms 不用寫);只能寫在主時間軸、不能是最後一步。也能寫在 demo[].do[] 與場景的 initial。章節格式寫在場景上:"scenery": {"mood": "night"}(或 false),場景開始時換;用 live_set_scene 的 set:{scenery:…} 改,null 是刪掉這個欄位。`

// sceneryNote 附在腳本格式說明後面(含步驟換景)。
var sceneryNote = fmt.Sprintf(`- 舞台佈景(選填):腳本頂層 "scenery": {"set": "<場景組>"} 把舞台底色換成佈景。場景組用 scenery_list 查(內建四組寫名字,其他寫 id@版本;scenery_create 可以建新的);mood:%s 或場景組自訂的;另有 fade(0–1,預設 %v)、blur(0–20,預設 %v)、objects/scatter(自帶散佈物件,格式見 web/src/anim/README.md)。只改佈景用 live_set_scenery。`+"\n"+sceneryStepNote,
	strings.Join(scenespec.Data.Moods, "、"), scenespec.Data.DefaultFade, scenespec.Data.DefaultBlur)

func sceneryTools() []Tool {
	object := func(desc string) map[string]any { return map[string]any{"type": "object", "description": desc} }
	spec := scenespec.Data
	fields := fmt.Sprintf("欄位:%s。set(場景組):引用見 scenery_list(自訂的寫 id@版本)。mood:%s。fade 0–1(預設 %v,越大越淡)、blur 0–20 px(預設 %v)。objects:{名稱:{%s}},svg 只收畫圖元素與畫圖屬性(不收 class、data-*;url() 只能寫 url(#id),屬性值不能有 & 與反斜線);motion 的 do 與參數:drift(speed 必填)、sway(angle、period)、bob(amp、period)、fall(speed、wobble、spin)。scatter:[{%s}],count 和 every 給一個(count 1–%v,every 至少 %v);fall 的物件要給 y(例 [300,\"ground\"])。沒寫場景組時一定要有 scatter。",
		strings.Join(spec.Fields, "、"), strings.Join(spec.Moods, "、"), spec.DefaultFade, spec.DefaultBlur,
		strings.Join(spec.ObjectKeys, "、"), strings.Join(spec.RuleKeys, "、"), spec.MaxCount, spec.MinEvery)
	return []Tool{
		{
			Name:        "live_get_scenery",
			Description: "只讀舞台佈景(腳本頂層 scenery),沒寫回 null。不更新版本。",
			InputSchema: map[string]any{"type": "object", "properties": map[string]any{}},
			Run: func(c Client, _ map[string]any) (string, error) {
				return liveCall(c, "GET", "/api/live-script/scenery", nil)
			},
		},
		{
			Name:        "live_set_scenery",
			Description: "只改舞台佈景(腳本頂層 scenery),不用整份上傳。三選一:set = 深度合併進現有佈景(沒有就新增;陣列整個取代,值 null 刪鍵);definition = 整個取代;remove:true = 拿掉佈景。回傳 {version, check, scenery, changed:{fields}}。" + fields + "範例:{\"set\":{\"set\":\"park\",\"mood\":\"dusk\"}}、{\"remove\":true}。",
			InputSchema: map[string]any{"type": "object", "properties": map[string]any{
				"set":        object("深度合併進現有佈景的物件"),
				"definition": object("整個取代佈景"),
				"remove":     map[string]any{"type": "boolean", "description": "true = 拿掉佈景"},
			}},
			Run: func(c Client, args map[string]any) (string, error) {
				body := map[string]any{}
				for _, k := range []string{"set", "definition", "remove"} {
					v, ok := args[k]
					if !ok {
						continue
					}
					if _, isObj := v.(map[string]any); k != "remove" && !isObj {
						return "", fmt.Errorf("%s 要是物件,例:{\"set\":{\"set\":\"park\"}}", k)
					}
					if _, isBool := v.(bool); k == "remove" && !isBool {
						return "", fmt.Errorf("remove 要是 true 或 false")
					}
					body[k] = v
				}
				if len(body) == 0 {
					return "", fmt.Errorf("set、definition、remove 三選一,例:{\"set\":{\"set\":\"park\"}}")
				}
				return liveCall(c, "PUT", "/api/live-script/scenery", body)
			},
		},
	}
}
