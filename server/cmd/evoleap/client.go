package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/tim72117/evoleap/internal/livetools"
	"io"
	"net/http"
	"os"
	"time"
)

// client 呼叫 evoleap 伺服器的 API,帶上這個主機的登入 token(Authorization: Bearer)。
type client struct {
	api   string
	token string
	http  *http.Client
}

func newClient(api string) *client {
	token, _ := loadToken(api)
	return &client{api: api, token: token, http: &http.Client{Timeout: 60 * time.Second}}
}

// raw 送出請求,回傳成功時的原始內容;失敗時把伺服器的錯誤訊息轉成 error
func (c *client) raw(method, path string, body []byte) ([]byte, error) {
	req, err := http.NewRequest(method, c.api+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	data, err := io.ReadAll(res.Body)
	if err != nil {
		return nil, err
	}
	if res.StatusCode >= 300 {
		var e struct{ Message, Error string }
		_ = json.Unmarshal(data, &e)
		switch {
		case res.StatusCode == http.StatusUnauthorized:
			return nil, fmt.Errorf("沒有登入或登入已過期,請先執行 evoleap login(%s)", c.api)
		case res.StatusCode == http.StatusForbidden && e.Message != "":
			return nil, &httpError{Status: res.StatusCode, Code: e.Error, msg: fmt.Sprintf("沒有權限:%s", e.Message)}
		case e.Message != "":
			return nil, &httpError{Status: res.StatusCode, Code: e.Error, msg: fmt.Sprintf("%s(HTTP %d)", e.Message, res.StatusCode)}
		}
		return nil, &httpError{Status: res.StatusCode, Code: e.Error, msg: fmt.Sprintf("HTTP %d", res.StatusCode)}
	}
	return data, nil
}

// httpError 是伺服器回非 2xx 的錯誤;mustDo 對 404 用專用結束碼 exitNotFound,讓腳本不必比對錯誤文字
type httpError struct {
	Status int
	Code   string // 伺服器回的 error 欄位(例如 page_not_open)
	msg    string
}

func (e *httpError) Error() string { return e.msg }

// ErrorCode 讓 livetools 依後端的 error 代碼(page_not_open、not_authorized、project_not_displayed…)補上 AI 看得懂的處理建議
func (e *httpError) ErrorCode() string { return e.Code }

// exitNotFound:指令因為伺服器回 404(找不到資源,例如沒有草稿)而結束
const exitNotFound = 4

// do 送出 JSON(body 為 nil 時不送)並把回應解進 out
func (c *client) do(method, path string, body any, out any) error {
	var b []byte
	if body != nil {
		var err error
		if b, err = json.Marshal(body); err != nil {
			return err
		}
	}
	return c.doBody(method, path, b, out)
}

// doBody 送出已經是 JSON 的內容(例如腳本檔)並把回應解進 out
func (c *client) doBody(method, path string, body []byte, out any) error {
	data, err := c.raw(method, path, body)
	if err != nil {
		return err
	}
	if out == nil || len(data) == 0 {
		return nil
	}
	return json.Unmarshal(data, out)
}

// Do 與 WithTimeout 讓 client 成為 livetools.Client(即時腳本工具共用的管道)。
//
// 頁面剛斷線(後端重啟、重新整理、分頁切換)時伺服器回 409 page_not_open,這時什麼都還沒改,所以可以安全重試:
// 每秒一次、最多 pageRetryWait 秒,等頁面重新連上;仍連不上才把錯誤交回(訊息註明已等候多久)。
//
// 只對 page_not_open 重試:not_authorized(使用者拒絕或 60 秒沒回應)、project_not_displayed 等都不重試,直接把錯誤交回,
// 由 AI 照訊息請使用者處理(後端已經為授權提示阻塞等待過 60 秒,再重試只會再吵使用者一次)。
//
// 寫入工具重試安全的前提:後端在 409 page_not_open 時尚未修改任何東西(page_not_open 一律在改 doc 之前檢查)。
// 每次重試會往 stderr 印一行提示;只能寫 stderr,MCP 走 stdio JSON-RPC,stdout 不能被污染。
func (c *client) Do(method, path string, body any, out any) error {
	start := time.Now()
	deadline := start.Add(pageRetryWait)
	for {
		err := c.do(method, path, body, out)
		var he *httpError
		if err == nil || !errors.As(err, &he) || he.Status != http.StatusConflict || he.Code != "page_not_open" {
			return err
		}
		if !time.Now().Add(pageRetryEvery).Before(deadline) {
			return fmt.Errorf("%w;已自動重試約 %d 秒,頁面仍沒連上", err, int(pageRetryWait/time.Second))
		}
		fmt.Fprintf(os.Stderr, "頁面還沒連上,等待重連…(第 %d 秒)\n", int(time.Since(start)/time.Second)+1)
		time.Sleep(pageRetryEvery)
	}
}

// pageRetryWait / pageRetryEvery:MCP 工具遇到 409 page_not_open 時等頁面重連的總時間與間隔(測試會縮短)
var (
	pageRetryWait  = 8 * time.Second
	pageRetryEvery = time.Second
)

func (c *client) WithTimeout(d time.Duration) livetools.Client {
	cc := *c
	cc.http = &http.Client{Timeout: d}
	return &cc
}
