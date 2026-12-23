package scriptcheck

import "sort"

// tagDocs 是「面向」標籤:規則用標籤分類,CLI/API 用標籤切換要檢查哪些面向。
// 新增面向:在這裡加一行,再讓規則的 Tags 用它。沒有規則的面向先留骨架,之後有共同邏輯再加。
var tagDocs = map[string]string{
	"interactive": "互動:互動點與互動場景(提示呼吸、觸發按鈕…)",
	"interface":   "介面:演員、props、動作、參數、目標是否被支援(依各演員 INTERFACE.md,由 ifacespec 內嵌)",
	"narration":   "旁白:narration / say 的格式與內容",
	"structure":   "結構:腳本欄位、步驟、id 的基本格式",
	"voice":       "語音:配音設定、音檔對應(骨架,尚無規則)",
	"timing":      "時間:ms、at、場景長度(骨架,尚無規則)",
	"i18n":        "翻譯:多語言內容是否齊全(骨架,尚無規則)",
}

// TagInfo 是標籤與它底下的規則數。
type TagInfo struct {
	Name  string   `json:"name"`
	Doc   string   `json:"doc"`
	Rules []string `json:"rules"`
}

// TagNames 回傳所有標籤名稱(排序)。
func TagNames() []string {
	out := make([]string, 0, len(tagDocs))
	for k := range tagDocs {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// Tags 回傳所有標籤與各自的規則代號。
func Tags() []TagInfo {
	out := []TagInfo{}
	for _, name := range TagNames() {
		ti := TagInfo{Name: name, Doc: tagDocs[name], Rules: []string{}}
		for _, r := range Rules() {
			if hasAny(r.Tags, []string{name}) {
				ti.Rules = append(ti.Rules, r.ID)
			}
		}
		out = append(out, ti)
	}
	return out
}
