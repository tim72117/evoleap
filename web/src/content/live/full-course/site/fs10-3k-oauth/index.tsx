// fs10-3k-oauth:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "用 Google 帳號登入"
export { css, js }

export default function Fs103kOauth() {
  return (
    <>
      {" "}
      <div className="page" data-v="flow" data-hi="none" data-n="0" data-t="none" data-ck="no" data-f="0" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=flow">流程</button>
          <button type="button" data-set="v=token">ID Token</button>
          <button type="button" data-set="v=allow">允許網址</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">用 Google 帳號登入</div>
          <div className="nodes">
            <div className="node" data-k="br">
              瀏覽器
              <small>小森烘焙網頁</small>
            </div>
            <div className="node" data-k="gg">
              Google
              <small>負責認人</small>
            </div>
            <div className="node" data-k="sv">
              你的伺服器
              <small />
            </div>
          </div>
          <div className="line " data-k="n1" data-if="n=1|2|3|4|5|6|7">
            <span className="who">瀏覽器 → Google</span>
            我是小森烘焙（用戶端 ID 1234）
          </div>
          <div className="line warn" data-k="n2" data-if="n=2|3|4|5|6|7">
            <span className="who">Google</span>
            檢查：網址在允許清單裡嗎？
          </div>
          <div className="line ok" data-k="n3" data-if="n=3|4|5|6|7">
            <span className="who">Google</span>
            客人在 Google 的頁面輸入密碼
          </div>
          <div className="line key" data-k="n4" data-if="n=4|5|6|7">
            <span className="who">Google → 瀏覽器</span>
            ID Token（Google 蓋章的身分證明）
          </div>
          <div className="line key" data-k="n5" data-if="n=5|6|7">
            <span className="who">瀏覽器 → 伺服器</span>
            把 ID Token 交給伺服器
          </div>
          <div className="line warn" data-k="n6" data-if="n=6|7">
            <span className="who">伺服器</span>
            檢查章、給誰的、過期沒
          </div>
          <div className="line ok" data-k="n7" data-if="n=7">
            <span className="who">伺服器 → 瀏覽器</span>
            通過：Set-Cookie: sid=…
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=token">
          {" "}
          <div className="ttl">ID Token：三段，用點隔開</div>
          <div className="chips">
            <button className="chip" data-set="t=h">① 標頭</button>
            <button className="chip" data-set="t=p">② 內容</button>
            <button className="chip" data-set="t=s">③ 簽名</button>
          </div>
          <div className="code" style={{ marginBottom: "8px" }}>eyJhbGci…　.　eyJpc3Mi…　.　Xk9fQ2…</div>
          <div data-if="t=h">
            <div className="code">
              <div>{"{ \"alg\": \"RS256\" }"}</div>
            </div>
            <div className="muted">用什麼方法簽名</div>
          </div>
          <div data-if="t=p">
            <div className="code">
              <div>{"{ \"iss\": \"accounts.google.com\","}</div>
              <div>{"  \"aud\": \"1234（你的用戶端 ID）\","}</div>
              <div>{"  \"email\": \"an@example.com\","}</div>
              <div>{"  \"exp\": 1794200000 }"}</div>
            </div>
          </div>
          <div data-if="t=s" className="card">Google 的章：內容改一個字，章就對不上</div>
          <div className="card" data-k="aud" data-if="ck=yes" style={{ marginTop: "8px" }}>
            <b>aud 一定要是你的用戶端 ID</b>
            <div className="muted">別的網站拿到的 Token 不能登入你的網站</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=allow">
          {" "}
          <div className="ttl">允許的網址在防什麼？</div>
          <div className="col">
            <div className="card" data-k="list">
              <b>允許清單</b>
              ：正式網址、本機測試網址
            </div>
          </div>
          <div style={{ marginTop: "8px" }}>
            <div className="line bad" data-k="f1" data-if="f=1|2">
              <span className="who">假冒的網站 → Google</span>
              我是小森烘焙（1234）
            </div>
            <div className="line ok" data-k="f2" data-if="f=2">
              <span className="who">Google</span>
              網址不在允許清單：拒絕
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">認人交給 Google</div>
            <div className="card" data-k="b">用戶端 ID：公開的登記編號</div>
            <div className="card" data-k="c">允許的網址：擋假網站</div>
            <div className="card" data-k="d">ID Token：伺服器檢查章、aud、過期</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 請你把「用戶端 ID」貼給它</div>
          <div className="sub">可以嗎？</div>
          <table>
            <tbody>
              <tr>
                <th>項目</th>
                <th>能公開嗎</th>
              </tr>
              <tr data-k="qi">
                <td>用戶端 ID</td>
                <td>
                  <span data-if="a=yes">✓ 本來就在網頁上</span>
                </td>
              </tr>
              <tr data-k="qs">
                <td>用戶端密碼</td>
                <td>
                  <span data-if="a=yes">✗ 保密</span>
                </td>
              </tr>
              <tr data-k="qp">
                <td>你的帳號密碼</td>
                <td>
                  <span data-if="a=yes">✗ 保密</span>
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=flow" />
          <button data-set="n=1" />
          <button data-set="hi=n1" />
          <button data-set="n=2" />
          <button data-set="hi=n2" />
          <button data-set="n=3" />
          <button data-set="hi=n3" />
          <button data-set="n=4" />
          <button data-set="hi=n4" />
          <button data-set="n=5" />
          <button data-set="hi=n5" />
          <button data-set="n=6" />
          <button data-set="hi=n6" />
          <button data-set="n=7" />
          <button data-set="hi=n7" />
          <button data-set="v=token" />
          <button data-set="t=h" />
          <button data-set="t=p" />
          <button data-set="t=s" />
          <button data-set="ck=yes" />
          <button data-set="hi=aud" />
          <button data-set="v=allow" />
          <button data-set="hi=list" />
          <button data-set="f=1" />
          <button data-set="hi=f1" />
          <button data-set="f=2" />
          <button data-set="hi=f2" />
          <button data-set="v=end" />
          <button data-set="hi=d" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
          <button data-set="hi=qs" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
