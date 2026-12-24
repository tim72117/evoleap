package scriptcheck

import (
	"os"
	"regexp"
	"slices"
	"testing"
)

// 封面插圖代號有三份手維護清單:前端 cover.ts 的 COVER_ART_NAMES、前端實際畫圖的 CoverArt.tsx 的 COVER_ART、
// 這裡的 coverArts。任一份漏加會變成「檢查器拒絕合法封面」或「檢查器放行但封面不顯示」,所以三份必須一致。
// 沒有 web/(例如 Docker 建置環境)時略過。
func TestCoverArtsMatchFrontend(t *testing.T) {
	read := func(p string) string {
		b, err := os.ReadFile(p)
		if err != nil {
			t.Skip("沒有 web/ 目錄,略過封面插圖代號一致性檢查")
		}
		return string(b)
	}
	keys := regexp.MustCompile(`'([a-z0-9-]+)'`)
	pick := func(src, pattern string) []string {
		m := regexp.MustCompile(pattern).FindStringSubmatch(src)
		if m == nil {
			t.Fatalf("解析不到 %s(格式改了?請一併更新這個測試)", pattern)
		}
		var out []string
		for _, k := range keys.FindAllStringSubmatch(m[1], -1) {
			out = append(out, k[1])
		}
		slices.Sort(out)
		return out
	}
	names := pick(read("../../../web/src/live/cover.ts"), `COVER_ART_NAMES: readonly string\[\] = \[([^\]]*)\]`)
	art := pick(read("../../../web/src/live/cover/CoverArt.tsx"), `COVER_ART: Record<string, \(\) => JSX\.Element> = \{([^}]*)\}`)
	want := slices.Clone(coverArts)
	slices.Sort(want)
	if !slices.Equal(names, want) {
		t.Errorf("cover.ts 的 COVER_ART_NAMES %v 與 rule_structure.go 的 coverArts %v 不一致", names, want)
	}
	if !slices.Equal(art, want) {
		t.Errorf("CoverArt.tsx 的 COVER_ART %v 與 rule_structure.go 的 coverArts %v 不一致", art, want)
	}
}
