// Package scriptcheck 是腳本(課程腳本 JSON)的靜態檢查:不開瀏覽器,只讀腳本內容。
//
// 架構:規則(Rule)+ 標籤(Tag,面向)。每條規則一個檔案,在 init() 裡 Register 登記,
// 新增規則不用改其他程式;標籤用來切換要檢查的面向(interactive、narration、structure…)。
// 使用方式見 README.md。
package scriptcheck

import (
	"encoding/json"
	"fmt"
	"slices"
	"sort"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptscene"
)

// Severity 是規則的嚴重度:error 會讓 CLI 結束碼非 0,warn 只提醒。
type Severity string

const (
	SeverityError Severity = "error"
	SeverityWarn  Severity = "warn"
)

// Issue 是一個檢查結果。
type Issue struct {
	Rule     string   `json:"rule"`
	Severity Severity `json:"severity"`
	// Path 指出位置,例如 steps[1]#git-play.scenes[ask](#後面是步驟的 id)
	Path    string `json:"path"`
	Message string `json:"message"`
	// Fix 是建議的修法(可含最小範例)
	Fix string `json:"fix,omitempty"`
}

// Script 是解析後的腳本:Raw 是頂層物件,Steps 是 steps 陣列(沒有或型別不對時為 nil,由 structure 規則回報)。
type Script struct {
	Raw   map[string]any
	Steps []any
	// SceneErr 是頂層 scenes 展開失敗的原因(scriptscene.Normalize 的錯誤);失敗時 Raw/Steps 維持原樣,
	// 由 scene-structure 規則回報。
	SceneErr error

	memo map[string][]Issue // 共用走訪的結果(規則代號 → 問題),見 rule_interface.go 的 analyze

	sets    SetResolver          // 查場景組內容;nil = 查不到(離線)
	setMemo map[string]setLookup // 見 sceneryset.go 的 sceneSet
}

// Parse 解析腳本 JSON(頂層必須是物件)。
func Parse(data []byte) (*Script, error) {
	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		return nil, fmt.Errorf("腳本不是 JSON 物件:%w", err)
	}
	s := &Script{Raw: raw}
	// 頂層 scenes(通用場景)先分配回包住 from 的步驟,後面的規則一律讀 step["scenes"]
	if norm, err := scriptscene.Normalize(raw); err != nil {
		s.SceneErr = err
	} else {
		s.Raw = norm
	}
	s.Steps, _ = s.Raw["steps"].([]any)
	return s, nil
}

// Rule 是一條檢查規則。
type Rule struct {
	ID       string // 唯一代號,kebab-case
	Doc      string // 一句話說明在檢查什麼
	Tags     []string
	Severity Severity
	Check    func(s *Script) []Issue
}

var registry = map[string]Rule{}

// Register 登記一條規則(通常在規則檔的 init() 呼叫)。ID 重複、沒標籤、標籤未定義時 panic,讓寫錯的規則在測試就被抓到。
func Register(r Rule) {
	switch {
	case r.ID == "" || r.Check == nil || r.Doc == "":
		panic("scriptcheck: 規則要有 ID、Doc、Check:" + r.ID)
	case r.Severity != SeverityError && r.Severity != SeverityWarn:
		panic("scriptcheck: 規則 " + r.ID + " 的 Severity 要是 error 或 warn")
	case len(r.Tags) == 0:
		panic("scriptcheck: 規則 " + r.ID + " 至少要有一個標籤")
	}
	if _, dup := registry[r.ID]; dup {
		panic("scriptcheck: 規則 ID 重複:" + r.ID)
	}
	for _, t := range r.Tags {
		if _, ok := tagDocs[t]; !ok {
			panic("scriptcheck: 規則 " + r.ID + " 用了未定義的標籤 " + t + "(先在 tags.go 加)")
		}
	}
	registry[r.ID] = r
}

// Rules 回傳所有規則,依 ID 排序。
func Rules() []Rule {
	out := make([]Rule, 0, len(registry))
	for _, r := range registry {
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out
}

// Options 是這次要跑哪些規則。全部不給 = 跑全部規則。
type Options struct {
	Tags        []string    // 只跑有這些標籤之一的規則
	SkipTags    []string    // 排除有這些標籤之一的規則
	RuleIDs     []string    // 只跑這些規則
	MinSeverity Severity    // 回報門檻:warn(預設,全部)或 error(只回報 error)
	Sets        SetResolver // 查腳本引用的自訂場景組;nil = 只認得內建第 1 版,其他提醒「無法確認」
}

// Select 依選項挑出要跑的規則;標籤或規則代號不存在時回傳錯誤(避免打錯字卻以為全部通過)。
func Select(o Options) ([]Rule, error) {
	for _, t := range append(slices.Clone(o.Tags), o.SkipTags...) {
		if _, ok := tagDocs[t]; !ok {
			return nil, fmt.Errorf("沒有這個標籤:%s(有:%s)", t, strings.Join(TagNames(), "、"))
		}
	}
	for _, id := range o.RuleIDs {
		if _, ok := registry[id]; !ok {
			return nil, fmt.Errorf("沒有這條規則:%s", id)
		}
	}
	var out []Rule
	for _, r := range Rules() {
		if len(o.RuleIDs) > 0 && !slices.Contains(o.RuleIDs, r.ID) {
			continue
		}
		if len(o.Tags) > 0 && !hasAny(r.Tags, o.Tags) {
			continue
		}
		if hasAny(r.Tags, o.SkipTags) {
			continue
		}
		out = append(out, r)
	}
	return out, nil
}

func hasAny(have, want []string) bool {
	for _, w := range want {
		if slices.Contains(have, w) {
			return true
		}
	}
	return false
}

// Run 對一份腳本 JSON 跑規則,回傳問題(依規則 ID、再依出現順序)。
func Run(data []byte, o Options) ([]Issue, error) {
	s, err := Parse(data)
	if err != nil {
		return nil, err
	}
	s.sets = o.Sets
	rules, err := Select(o)
	if err != nil {
		return nil, err
	}
	issues := []Issue{}
	for _, r := range rules {
		for _, is := range r.Check(s) {
			is.Rule, is.Severity = r.ID, r.Severity
			if o.MinSeverity == SeverityError && is.Severity != SeverityError {
				continue
			}
			issues = append(issues, is)
		}
	}
	return issues, nil
}

// HasError 回傳問題裡有沒有 error。
func HasError(issues []Issue) bool {
	for _, i := range issues {
		if i.Severity == SeverityError {
			return true
		}
	}
	return false
}

// stepPath 組出步驟的位置文字:steps[3] 或 steps[3]#id。
func stepPath(i int, step map[string]any) string {
	p := fmt.Sprintf("steps[%d]", i)
	if id, _ := step["id"].(string); id != "" {
		p += "#" + id
	}
	return p
}

// eachStep 逐一走過 steps 裡的物件步驟。
func eachStep(s *Script, f func(i int, step map[string]any)) {
	for i, raw := range s.Steps {
		if m, ok := raw.(map[string]any); ok {
			f(i, m)
		}
	}
}
