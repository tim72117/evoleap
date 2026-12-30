package store

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
)

func TestScenerySets(t *testing.T) {
	ctx := context.Background()
	dsn := filepath.Join(t.TempDir(), "s.db")
	s, err := Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	// 再啟動一次不會多出版本
	if s, err = Connect(dsn); err != nil {
		t.Fatal(err)
	}
	sets, err := s.ScenerySets(ctx, "")
	if err != nil || len(sets) != 4 {
		t.Fatalf("sets = %+v, %v", sets, err)
	}
	for _, set := range sets {
		if set.LatestVersion != 1 || set.Visibility != ScenerySetOfficial {
			t.Fatalf("set = %+v", set)
		}
	}
	v1, err := s.ScenerySetVersionOf(ctx, "park", 1, "")
	if err != nil || !strings.Contains(string(v1.Content), `"schemaVersion":1`) {
		t.Fatalf("park@1 = %v", err)
	}
	// 種子內容變了:加第 2 版,第 1 版不動;改回舊內容也不再加
	for _, raw := range []string{`{"sky":"#000000","ground":"none","layers":[],"props":[]}`, `{"props":[],"layers":[],"ground":"none","sky":"#000000"}`} {
		if err := seedScenerySet(s.db, "park", []byte(raw)); err != nil {
			t.Fatal(err)
		}
	}
	if again, err := s.ScenerySetVersionOf(ctx, "park", 1, ""); err != nil || again.Hash != v1.Hash {
		t.Fatalf("park@1 變了: %v", err)
	}
	if _, err := s.ScenerySetVersionOf(ctx, "park", 2, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ScenerySetVersionOf(ctx, "park", 3, ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("park@3 = %v", err)
	}
	// private 只有擁有者讀得到
	if err := s.db.Create(&scenerySetRow{ID: "mine", OwnerID: "u1", Title: "t", Visibility: ScenerySetPrivate, LatestVersion: 1}).Error; err != nil {
		t.Fatal(err)
	}
	if err := s.db.Create(&scenerySetVersionRow{SetID: "mine", Version: 1, Content: "{}", Hash: "h"}).Error; err != nil {
		t.Fatal(err)
	}
	for _, who := range []string{"", "u2"} {
		if _, err := s.ScenerySetVersionOf(ctx, "mine", 1, who); !errors.Is(err, ErrNotFound) {
			t.Fatalf("%q 讀得到私人場景組: %v", who, err)
		}
		if list, _ := s.ScenerySets(ctx, who); len(list) != 4 {
			t.Fatalf("%q 列得到私人場景組", who)
		}
	}
	if _, err := s.ScenerySetVersionOf(ctx, "mine", 1, "u1"); err != nil {
		t.Fatal(err)
	}
}

// 內建第 1 版凍結:裸名永遠指它,已經存進各資料庫的內容不會跟著種子改。要改內建場景,保留這份、
// 改種子之後資料庫會多一版(腳本用 name@2);這裡的雜湊不要改。
// (bobo 兩組還沒部署到任何地方,第一次部署前可以更新雜湊。)
func TestSceneryBuiltinV1Frozen(t *testing.T) {
	want := map[string]string{
		"park":      "e31ec1081ca9d93fa1bed11d39d8fbdf8935aabe3f42d3c3c4de2997c6c041f7",
		"classroom": "6f26c386e89a79561dc12666548582bd4af6cb9f08d771d689bca96b92366200",
		"bobo-park": "9b412f417e71648cd66ebefd7c7d904ed3fbb0f73f08efa4fc180aedf50d4824",
		"bobo-home": "6c658612483dbd5f518860981de2b34441e4bc09afaf42525b291b0d71cd1e64",
	}
	for _, name := range scenespec.SetNames() {
		raw, err := scenespec.Seed(name)
		if err != nil {
			t.Fatal(err)
		}
		if got := scenerySetHash(t, string(raw)); got != want[name] {
			t.Errorf("%s 的種子變了(雜湊 %s):已部署的第 1 版不會跟著改,前後端打包的內建內容會和資料庫不一致", name, got)
		}
	}
}
