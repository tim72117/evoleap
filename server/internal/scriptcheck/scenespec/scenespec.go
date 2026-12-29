// Package scenespec 是舞台佈景(腳本頂層 scenery)的規格:web/scripts/gen-scenery-spec.mjs 由前端來源產生 spec.json,go:embed 進伺服器。
package scenespec

import (
	_ "embed"
	"encoding/json"
)

//go:embed spec.json
var raw []byte

// Set 是一個場景組:檢查只需要它的色調名稱、物件(名稱與動法)與散佈規則。
type Set struct {
	Name    string         `json:"name"`
	Moods   []string       `json:"moods"`
	Objects map[string]any `json:"objects"`
	Scatter []any          `json:"scatter"`
}

// Spec 是佈景規格。
type Spec struct {
	Sets          []Set               `json:"sets"`
	Moods         []string            `json:"moods"`
	Fields        []string            `json:"fields"`
	DefaultFade   float64             `json:"defaultFade"`
	DefaultBlur   float64             `json:"defaultBlur"`
	SVGTags       []string            `json:"svgTags"`
	SVGAttrs      []string            `json:"svgAttrs"`
	SVGStyleProps []string            `json:"svgStyleProps"`
	SVGFuncs      []string            `json:"svgFuncs"`
	ObjectKeys    []string            `json:"objectKeys"`
	RuleKeys      []string            `json:"ruleKeys"`
	MotionKeys    map[string][]string `json:"motionKeys"`
	MaxCount      float64             `json:"maxCount"`
	MinEvery      float64             `json:"minEvery"`
	MinDepth      float64             `json:"minDepth"`
}

// Data 是解析好的規格(內嵌檔壞掉時啟動就 panic,測試抓得到)。
var Data = func() Spec {
	var s Spec
	if err := json.Unmarshal(raw, &s); err != nil {
		panic("scenespec: " + err.Error())
	}
	return s
}()

// Raw 是內嵌的 spec.json 原文(過期檢查用)。
func Raw() []byte { return raw }

// SetNames 是內建場景組名稱(照前端順序)。
func SetNames() []string {
	out := make([]string, len(Data.Sets))
	for i, s := range Data.Sets {
		out[i] = s.Name
	}
	return out
}
