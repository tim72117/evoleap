package scenespec

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// 重新用 node 產生器產生,必須和已提交的 spec.json 完全一致。沒有 web/、node,或 node 太舊(不能 import .ts)時略過。
func TestSpecUpToDate(t *testing.T) {
	gen, err := filepath.Abs("../../../../web/scripts/gen-scenery-spec.mjs")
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
		if strings.Contains(stderr.String(), "ERR_UNKNOWN_FILE_EXTENSION") {
			t.Skip("node 版本不能直接 import .ts,略過一致性檢查")
		}
		t.Fatalf("產生器失敗:%v\n%s", err, stderr.String())
	}
	if !bytes.Equal(out.Bytes(), Raw()) {
		t.Fatal("scenespec/spec.json 過期:請執行 node web/scripts/gen-scenery-spec.mjs 重新產生並一起提交")
	}
}
