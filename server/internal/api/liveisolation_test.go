package api

import (
	"testing"
	"time"
)

// 兩位使用者共用同一個 liveScripts:一位的專案、腳本、素材、訂閱、截圖、風格選擇,另一位都看不到也碰不到。
func TestLiveUsersAreIsolated(t *testing.T) {
	st := &slowLiveStore{slowUser: "-"}
	l := newLiveScripts()
	l.persist = st

	// A 改腳本、加素材、建第二個專案
	if _, err := l.update("A", func(s map[string]any) (map[string]any, error) {
		s["title"] = "A 的影片"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := l.setAsset("A", "secret", &liveAsset{HTML: "<p>A only</p>"}); err != nil {
		t.Fatal(err)
	}
	listA, err := l.createDoc("A", "A 的第二支", false)
	if err != nil {
		t.Fatal(err)
	}
	aDoc := listA.Current

	// B 看到的是自己的預設專案,沒有 A 的內容
	b := l.get("B")
	if b.Script["title"] == "A 的影片" || len(b.AssetNames) != 0 || len(b.Docs) != 1 {
		t.Fatalf("B 看到了 A 的資料: title=%v assets=%v docs=%d", b.Script["title"], b.AssetNames, len(b.Docs))
	}
	for _, d := range l.listDocs("B").Items {
		if d.ID == aDoc || d.Name == "A 的第二支" {
			t.Fatal("B 的專案清單出現 A 的專案")
		}
	}
	// B 不能用 A 的專案 id 開啟、改名、刪除(一律找不到)
	if _, err := l.openDoc("B", aDoc); err == nil {
		t.Fatal("B 開啟了 A 的專案")
	}
	if _, err := l.renameDoc("B", aDoc, "被改名"); err == nil {
		t.Fatal("B 改了 A 的專案名稱")
	}
	if _, err := l.deleteDoc("B", aDoc); err == nil {
		t.Fatal("B 刪了 A 的專案")
	}
	if l.listDocs("A").Items[1].Name != "A 的第二支" {
		t.Fatal("A 的專案被 B 動到")
	}

	// 唯讀讀取:拿得到非目前專案的腳本與素材,且不切換;B 讀不到 A 的
	first := l.listDocs("A").Items[0].ID
	if snap, err := l.readDoc("A", first); err != nil || snap.Script["title"] != "A 的影片" || snap.Assets == nil || (*snap.Assets)["secret"].HTML == "" {
		t.Fatalf("readDoc: snap=%v err=%v", snap.Script, err)
	}
	if got := l.listDocs("A").Current; got != aDoc {
		t.Fatalf("readDoc 切換了目前專案: %s", got)
	}
	if _, err := l.readDoc("B", first); err == nil {
		t.Fatal("B 讀到了 A 的專案")
	}

	// B 改自己的,A 不受影響
	if _, err := l.update("B", func(s map[string]any) (map[string]any, error) {
		s["title"] = "B 的影片"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	if got := l.get("A").Script["title"]; got == "B 的影片" {
		t.Fatal("A 看到 B 的腳本")
	}

	// 訂閱只收自己的推播
	subA, _, cancelA := l.subscribe("A")
	defer cancelA()
	subB, _, cancelB := l.subscribe("B")
	defer cancelB()
	if _, err := l.update("B", func(s map[string]any) (map[string]any, error) { s["title"] = "B 再改"; return s, nil }); err != nil {
		t.Fatal(err)
	}
	select {
	case <-subA.scripts:
		t.Fatal("A 的頁面收到 B 的推播")
	default:
	}
	select {
	case <-subB.scripts:
	case <-time.After(time.Second):
		t.Fatal("B 的頁面沒收到自己的推播")
	}

	// 截圖:B 不能替 A 的截圖請求交付結果
	done := make(chan struct{})
	go func() {
		defer close(done)
		_, _ = l.capture("A", nil, "svg")
	}()
	var capID string
	select {
	case ev := <-subA.events:
		capID = ev.Capture.ID
	case <-time.After(2 * time.Second):
		t.Fatal("A 的頁面沒收到截圖請求")
	}
	if l.deliverCapture("B", capID, liveCaptureResult{Image: "x"}) {
		t.Fatal("B 交付了 A 的截圖")
	}
	if !l.deliverCapture("A", capID, liveCaptureResult{Image: "ok"}) {
		t.Fatal("A 自己交付不了截圖")
	}
	<-done

	// 寫回資料庫時,每個專案都標著自己的使用者
	l.flush(false)
	st.mu.Lock()
	defer st.mu.Unlock()
	owners := map[string]string{}
	for id, p := range st.saved {
		owners[id] = p.UserID
	}
	if len(owners) < 3 {
		t.Fatalf("寫回的專案數不對: %v", owners)
	}
	if owners[aDoc] != "A" {
		t.Fatalf("A 的專案寫成了 %q", owners[aDoc])
	}
	for id, p := range st.saved {
		if p.UserID == "" {
			t.Fatalf("專案 %s 沒有使用者", id)
		}
	}
}
