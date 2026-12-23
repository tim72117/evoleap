package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"github.com/tim72117/evoleap/internal/livetools"
	"io"
	"net/http"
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
		var e struct{ Message string }
		_ = json.Unmarshal(data, &e)
		switch {
		case res.StatusCode == http.StatusUnauthorized:
			return nil, fmt.Errorf("沒有登入或登入已過期,請先執行 evoleap login(%s)", c.api)
		case res.StatusCode == http.StatusForbidden && e.Message != "":
			return nil, fmt.Errorf("沒有權限:%s", e.Message)
		case e.Message != "":
			return nil, &httpError{Status: res.StatusCode, msg: fmt.Sprintf("%s(HTTP %d)", e.Message, res.StatusCode)}
		}
		return nil, &httpError{Status: res.StatusCode, msg: fmt.Sprintf("HTTP %d", res.StatusCode)}
	}
	return data, nil
}

// httpError 是伺服器回非 2xx 的錯誤;mustDo 對 404 用專用結束碼 exitNotFound,讓腳本不必比對錯誤文字
type httpError struct {
	Status int
	msg    string
}

func (e *httpError) Error() string { return e.msg }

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
func (c *client) Do(method, path string, body any, out any) error {
	return c.do(method, path, body, out)
}

func (c *client) WithTimeout(d time.Duration) livetools.Client {
	cc := *c
	cc.http = &http.Client{Timeout: d}
	return &cc
}
