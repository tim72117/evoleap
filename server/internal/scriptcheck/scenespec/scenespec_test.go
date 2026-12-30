package scenespec

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

// 種子要和 web/src/anim/data/sets 一字不差。沒有 web/ 時略過。
func TestSeedsUpToDate(t *testing.T) {
	for _, name := range SetNames() {
		src, err := os.ReadFile(filepath.Join("../../../../web/src/anim/data/sets", name+".json"))
		if os.IsNotExist(err) {
			t.Skip("沒有 web/ 目錄,略過一致性檢查")
		}
		seed, serr := Seed(name)
		if err != nil || serr != nil || !bytes.Equal(src, seed) {
			t.Fatalf("%s 的種子過期:請執行 node web/scripts/gen-scenery-spec.mjs(%v %v)", name, err, serr)
		}
	}
}
