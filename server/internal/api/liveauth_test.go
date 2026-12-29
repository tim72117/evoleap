package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"
)

func authCode(err error) string {
	if e, ok := err.(errLiveScript); ok {
		return e.code
	}
	if err == nil {
		return ""
	}
	return err.Error()
}

// 寫入授權:顯示中的專案放行;沒有連線 409;別的專案要頁面回答(允許/拒絕/逾時);建立者自動授權。
func TestLiveAuthorize(t *testing.T) {
	defer func(g time.Duration) { liveReconnectGrace = g }(liveReconnectGrace)
	liveReconnectGrace = 0
	l := newLiveScripts()
	a := mustDoc(t, l, "u") // 沒有連線時建立:沒東西可授權
	b := mustDoc(t, l, "u")
	ctx := context.Background()

	if got := authCode(l.authorize(ctx, "u", a, "PUT /x")); got != "page_not_open" {
		t.Fatalf("沒有連線: %q", got)
	}
	if got := authCode(l.authorize(ctx, "u", "nope", "x")); got != "project_not_found" {
		t.Fatalf("不存在: %q", got)
	}
	if got := authCode(l.authorize(ctx, "u", "", "x")); got != "project_required" {
		t.Fatalf("沒帶: %q", got)
	}

	sub, _, _, cancel, err := l.subscribe("u", a)
	if err != nil {
		t.Fatal(err)
	}
	defer cancel()
	if err := l.authorize(ctx, "u", a, "x"); err != nil {
		t.Fatalf("顯示中的專案要放行: %v", err)
	}
	if got := authCode(l.requireDisplayed("u", b)); got != "project_not_displayed" {
		t.Fatalf("沒顯示: %q", got)
	}

	ask := func() <-chan error {
		ch := make(chan error, 1)
		go func() { ch <- l.authorize(ctx, "u", b, "PUT /api/live-script") }()
		return ch
	}
	recv := func() map[string]any {
		select {
		case n := <-sub.notes:
			if n.Event != "auth_request" {
				t.Fatalf("事件 %s", n.Event)
			}
			return n.Data.(map[string]any)
		case <-time.After(time.Second):
			t.Fatal("沒收到 auth_request")
		}
		return nil
	}
	// 兩個請求共用一個提示;允許後兩個都放行,之後這條連線存活期間不再問
	c1, c2 := ask(), ask()
	p := recv()
	time.Sleep(50 * time.Millisecond)
	select {
	case n := <-sub.notes:
		t.Fatalf("同一專案只該推一次: %+v", n)
	default:
	}
	if p["project"] != b || p["connId"] != sub.id {
		t.Fatalf("payload: %v", p)
	}
	if err := l.answerAuth("u", p["requestId"].(string), sub.id, true); err != nil {
		t.Fatal(err)
	}
	if e1, e2 := <-c1, <-c2; e1 != nil || e2 != nil {
		t.Fatalf("允許後要放行: %v %v", e1, e2)
	}
	if err := l.authorize(ctx, "u", b, "x"); err != nil {
		t.Fatalf("已授權: %v", err)
	}
	if got := authCode(l.answerAuth("u", p["requestId"].(string), "", true)); got != "request_not_found" {
		t.Fatalf("重複回答: %q", got)
	}

	// 拒絕
	l2 := newLiveScripts()
	a2 := mustDoc(t, l2, "u")
	b2 := mustDoc(t, l2, "u")
	sub2, _, _, cancel2, _ := l2.subscribe("u", a2)
	defer cancel2()
	ch := make(chan error, 1)
	go func() { ch <- l2.authorize(ctx, "u", b2, "x") }()
	n := <-sub2.notes
	_ = l2.answerAuth("u", n.Data.(map[string]any)["requestId"].(string), "", false)
	if got := authCode(<-ch); got != "not_authorized" {
		t.Fatalf("拒絕: %q", got)
	}

	// 逾時
	old := liveAuthTimeout
	liveAuthTimeout = 50 * time.Millisecond
	defer func() { liveAuthTimeout = old }()
	if got := authCode(l2.authorize(ctx, "u", b2, "x")); got != "not_authorized" {
		t.Fatalf("逾時: %q", got)
	}

	// 連線斷了,授權失效
	liveAuthTimeout = old
	cancel2()
	if got := authCode(l2.authorize(ctx, "u", b2, "x")); got != "page_not_open" {
		t.Fatalf("斷線後: %q", got)
	}

	// 有連線時建立專案:建立者自動授權給存活的連線
	l3 := newLiveScripts()
	sub3, _, list, cancel3, _ := l3.subscribe("u", "")
	defer cancel3()
	if list == nil || len(list.Items) != 0 {
		t.Fatalf("選擇專案畫面: %+v", list)
	}
	created, err := l3.createDoc("u", "新", false, "")
	if err != nil {
		t.Fatal(err)
	}
	if n := <-sub3.notes; n.Event != "docs" {
		t.Fatalf("清單更新事件: %s", n.Event)
	}
	if err := l3.authorize(ctx, "u", created.ID, "x"); err != nil {
		t.Fatalf("建立者自動授權: %v", err)
	}
	// 刪光也可以
	if _, err := l3.deleteDoc("u", created.ID); err != nil {
		t.Fatal(err)
	}
	if got := len(l3.listDocs("u").Items); got != 0 {
		t.Fatalf("刪光後: %d", got)
	}
	_ = http.StatusOK
}

// 換專案、分頁隱藏會斷線重連:寬限內重連,授權不失效、等待中的請求不失敗;寬限過了沒重連才算頁面關閉。
func TestLiveAuthorizeSurvivesReconnect(t *testing.T) {
	defer func(g time.Duration) { liveReconnectGrace = g }(liveReconnectGrace)
	liveReconnectGrace = 200 * time.Millisecond
	l := newLiveScripts()
	a := mustDoc(t, l, "u")
	b := mustDoc(t, l, "u")
	ctx := context.Background()
	sub, _, _, cancel, _ := l.subscribe("u", a)
	ch := make(chan error, 1)
	go func() { ch <- l.authorize(ctx, "u", b, "x") }()
	n := <-sub.notes
	cancel() // 換顯示的專案:舊連線先斷
	sub2, _, _, cancel2, _ := l.subscribe("u", b)
	defer cancel2()
	_ = sub2
	_ = l.answerAuth("u", n.Data.(map[string]any)["requestId"].(string), "", true)
	if err := <-ch; err != nil {
		t.Fatalf("重連後的授權: %v", err)
	}
	// 再斷線重連,已授權的專案仍有效
	cancel2()
	_, _, _, cancel3, _ := l.subscribe("u", a)
	defer cancel3()
	if err := l.authorize(ctx, "u", b, "x"); err != nil {
		t.Fatalf("重連後授權要保留: %v", err)
	}
	// 沒重連:寬限過後授權失效
	cancel3()
	time.Sleep(400 * time.Millisecond)
	if got := authCode(l.authorize(ctx, "u", b, "x")); got != "page_not_open" {
		t.Fatalf("頁面關閉後: %q", got)
	}
}

// 授權請求結束(回答、刪專案)時,頁面收到 auth_resolved 收回提示;專案被刪時等待者收到 404。
func TestLiveAuthResolvedNotify(t *testing.T) {
	defer func(g time.Duration) { liveReconnectGrace = g }(liveReconnectGrace)
	liveReconnectGrace = 0
	l := newLiveScripts()
	a := mustDoc(t, l, "u")
	b := mustDoc(t, l, "u")
	c := mustDoc(t, l, "u") // 連線前建立,才不會被當成建立者自動授權
	ctx := context.Background()
	sub, _, _, cancel, _ := l.subscribe("u", a)
	defer cancel()
	next := func(want string) map[string]any {
		select {
		case n := <-sub.notes:
			if n.Event != want {
				t.Fatalf("事件 %s,要 %s", n.Event, want)
			}
			return n.Data.(map[string]any)
		case <-time.After(2 * time.Second):
			t.Fatalf("沒收到 %s", want)
		}
		return nil
	}
	ch := make(chan error, 1)
	go func() { ch <- l.authorize(ctx, "u", b, "x") }()
	req := next("auth_request")
	_ = l.answerAuth("u", req["requestId"].(string), "", true)
	if err := <-ch; err != nil {
		t.Fatal(err)
	}
	if got := next("auth_resolved")["requestId"]; got != req["requestId"] {
		t.Fatalf("auth_resolved: %v", got)
	}
	// 專案在等授權時被刪
	go func() { ch <- l.authorize(ctx, "u", c, "x") }()
	for { // 略過 docs 等其他事件
		n := <-sub.notes
		if n.Event == "auth_request" {
			break
		}
	}
	if _, err := l.deleteDoc("u", c); err != nil {
		t.Fatal(err)
	}
	if got := authCode(<-ch); got != "project_not_found" {
		t.Fatalf("刪專案: %q", got)
	}
}

// 登入會員(非管理員)各用自己的專案庫:建立、改寫自己的專案可以,別人的專案看不到;站內草稿仍只有管理員。
func TestLiveMemberOwnLibrary(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	rec := call(env.h, http.MethodPost, "/api/live-projects", `{"name":"amy 的影片"}`, amy)
	if rec.Code != http.StatusOK {
		t.Fatalf("會員建立專案: %d %s", rec.Code, rec.Body)
	}
	var made struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &made)
	if rec := call(env.h, http.MethodGet, "/api/live-script?project="+made.ID, "", amy); rec.Code != http.StatusOK {
		t.Errorf("讀自己的專案: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodGet, "/api/live-script?project="+made.ID, "", boss); rec.Code != http.StatusNotFound {
		t.Errorf("別人的專案要 404: %d", rec.Code)
	}
	if rec := call(env.h, http.MethodPost, "/api/live-projects/from-draft", `{"path":"lab/a.json"}`, amy); rec.Code != http.StatusForbidden {
		t.Errorf("會員讀站內草稿要 403: %d", rec.Code)
	}
}

// 一般會員目前只開放 svg 演員、不能建立網頁素材;管理員不受限。
func TestLiveMemberSvgOnly(t *testing.T) {
	env := newAdminEnv(t, "boss@example.com")
	boss := env.googleCookie(t, "boss@example.com")
	amy := registerCookie(t, env.h, "amy@example.com")
	mk := func(c *http.Cookie) string {
		rec := call(env.h, http.MethodPost, "/api/live-projects", `{}`, c)
		var made struct {
			ID string `json:"id"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &made)
		return made.ID
	}
	amyP, bossP := mk(amy), mk(boss)
	html := `{"script":{"cast":{"b":{"actor":"browser"}},"steps":[]}}`
	svg := `{"script":{"cast":{"s":{"actor":"svg"}},"steps":[]}}`
	if rec := call(env.h, http.MethodPut, "/api/live-script?skip_check=true&project="+amyP, html, amy); rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "actor_admin_only") {
		t.Errorf("會員用 browser 演員: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPut, "/api/live-script?skip_check=true&project="+amyP, svg, amy); rec.Code != http.StatusOK {
		t.Errorf("會員用 svg 演員: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPut, "/api/live-script/assets/my-page?project="+amyP, `{"html":"<p>x</p>"}`, amy); rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "html_admin_only") {
		t.Errorf("會員建立 html 素材: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPut, "/api/live-script?skip_check=true&project="+bossP, html, boss); rec.Code != http.StatusOK {
		t.Errorf("管理員用 browser 演員: %d %s", rec.Code, rec.Body)
	}
	if rec := call(env.h, http.MethodPut, "/api/live-script/assets/my-page?project="+bossP, `{"html":"<p>x</p>"}`, boss); rec.Code != http.StatusOK {
		t.Errorf("管理員建立 html 素材: %d %s", rec.Code, rec.Body)
	}
}
