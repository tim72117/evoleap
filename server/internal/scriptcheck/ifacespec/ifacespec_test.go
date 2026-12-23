package ifacespec

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestLoad(t *testing.T) {
	d, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if len(d.Specs) < 20 || len(d.KnownActors) < 50 {
		t.Fatalf("規範數量不合理:specs=%d actors=%d", len(d.Specs), len(d.KnownActors))
	}
	for _, k := range []string{"browser", "chat", "env-tabs"} {
		if d.Specs[k] == nil {
			t.Fatalf("缺少 %s 的規範", k)
		}
	}
	if d.RemovedActors["ai-float"] == "" || d.BrowserRegions["devtools"] != "devtools" || len(d.Stage) == 0 || len(d.LayoutKeys) == 0 {
		t.Fatal("共用常數不完整")
	}
}

// 重新用 node 產生器產生,必須和已提交的 spec.json 完全一致:演員的 INTERFACE.md 改了卻沒重跑產生器,這裡就失敗。
// 沒有 web/ 或 node(例如 Docker 建置環境)時略過。
func TestSpecUpToDate(t *testing.T) {
	gen, err := filepath.Abs("../../../../web/scripts/gen-interface-spec.mjs")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(gen); err != nil {
		t.Skip("沒有 web/ 目錄,略過一致性檢查")
	}
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("沒有 node,略過一致性檢查")
	}
	cmd := exec.Command(node, gen, "--stdout")
	var out, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &stderr
	if err := cmd.Run(); err != nil {
		t.Fatalf("產生器失敗:%v\n%s", err, stderr.String())
	}
	if !bytes.Equal(out.Bytes(), Raw()) {
		t.Fatal("ifacespec/spec.json 過期:請執行 node web/scripts/gen-interface-spec.mjs 重新產生並一起提交")
	}
}
