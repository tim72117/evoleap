package scriptcheck

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"
)

// 惡意內容(大量巢狀函式)要很快被擋下,不能讓驗證吃掉整顆 CPU。
func TestCheckSetDefHostileNestedFunctions(t *testing.T) {
	fill := func(head, fn string) string { return head + strings.Repeat(fn, (32000-len(head))/len(fn)) }
	for name, svg := range map[string]string{
		"scale": fill(`<rect transform="`, "scale(") + `"/>`,
		"blur":  fill(`<rect style="filter:`, "blur(") + `"/>`,
		"多屬性":   fill(`<rect transform="`, "scale(1)") + `"/>`,
	} {
		var layers []map[string]any
		for i := range 8 {
			layers = append(layers, map[string]any{"id": fmt.Sprint("l", i), "depth": 0, "span": []int{0, 10}, "svg": svg})
		}
		content, _ := json.Marshal(map[string]any{"sky": "#000000", "ground": "none", "layers": layers, "props": []any{}})
		start := time.Now()
		problems := CheckSetDef(content)
		took := time.Since(start)
		t.Logf("%s:%v,%d 個問題", name, took, len(problems))
		if len(problems) == 0 {
			t.Errorf("%s 要被擋下", name)
		}
		if took > time.Second {
			t.Errorf("%s 太慢:%v", name, took)
		}
		total := 0
		for _, p := range problems {
			total += len(p)
		}
		if len(problems) > 50 || total > 40000 {
			t.Errorf("%s:錯誤清單太大(%d 個、%d 位元組)", name, len(problems), total)
		}
	}
}
