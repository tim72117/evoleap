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

	// A 建專案、改腳本、加素材、建第二個專案
	aFirst := mustDoc(t, l, "A")
	if _, err := l.update("A", aFirst, func(s map[string]any) (map[string]any, error) {
		s["title"] = "A 的影片"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := l.setAsset("A", aFirst, "secret", &liveAsset{HTML: "<p>A only</p>"}); err != nil {
		t.Fatal(err)
	}
	created, err := l.createDoc("A", "A 的第二支", false, "")
	if err != nil {
		t.Fatal(err)
	}
	aDoc := created.ID

	// B 沒有任何專案(不補預設專案),看不到 A 的
	if n := len(l.listDocs("B").Items); n != 0 {
		t.Fatalf("B 的專案庫應該是空的: %d", n)
	}
	if _, err := l.get("B", aFirst); err == nil || liveStatus(err) != 404 {
		t.Fatalf("B 讀到了 A 的專案: %v", err)
	}
	if _, err := l.get("B", ""); err == nil || liveStatus(err) != 400 {
		t.Fatalf("沒帶專案 id 應該 400: %v", err)
	}
	// B 不能用 A 的專案 id 改名、刪除(一律找不到)
	if _, err := l.renameDoc("B", aDoc, "被改名"); err == nil {
		t.Fatal("B 改了 A 的專案名稱")
	}
	if _, err := l.deleteDoc("B", aDoc); err == nil {
		t.Fatal("B 刪了 A 的專案")
	}
	if l.listDocs("A").Items[1].Name != "A 的第二支" {
		t.Fatal("A 的專案被 B 動到")
	}
	// 唯讀讀取:拿得到專案的腳本與素材;B 讀不到 A 的
	if snap, err := l.readDoc("A", aFirst); err != nil || snap.Script["title"] != "A 的影片" || snap.Assets == nil || (*snap.Assets)["secret"].HTML == "" {
		t.Fatalf("readDoc: snap=%v err=%v", snap.Script, err)
	}
	if _, err := l.readDoc("B", aFirst); err == nil {
		t.Fatal("B 讀到了 A 的專案")
	}

	// B 建自己的並改,A 不受影響
	bDoc := mustDoc(t, l, "B")
	if _, err := l.update("B", bDoc, func(s map[string]any) (map[string]any, error) {
		s["title"] = "B 的影片"
		return s, nil
	}); err != nil {
		t.Fatal(err)
	}
	if snap, _ := l.get("A", aFirst); snap.Script["title"] == "B 的影片" {
		t.Fatal("A 看到 B 的腳本")
	}

	// 訂閱只收自己的推播
	subA, _, _, cancelA, _ := l.subscribe("A", aFirst)
	defer cancelA()
	subB, _, _, cancelB, _ := l.subscribe("B", bDoc)
	defer cancelB()
	if _, err := l.update("B", bDoc, func(s map[string]any) (map[string]any, error) { s["title"] = "B 再改"; return s, nil }); err != nil {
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
	// B 不能訂閱 A 的專案
	if _, _, _, _, err := l.subscribe("B", aFirst); err == nil || liveStatus(err) != 404 {
		t.Fatalf("B 訂閱了 A 的專案: %v", err)
	}

	// 截圖:B 不能替 A 的截圖請求交付結果
	done := make(chan struct{})
	go func() {
		defer close(done)
		_, _ = l.capture("A", aFirst, nil, "svg")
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
