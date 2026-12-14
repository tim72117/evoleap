// fs15-3k-attacks:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "四種常見攻擊"
export { css, js }

export default function Fs153kAttacks() {
  return (
    <>
      {" "}
      <div className="page" data-v="trust" data-hi="none" data-x="0" data-y="0" data-z="0" data-w="0">
        {" "}
        <nav>
          <button type="button" data-set="v=trust">共同點</button>
          <button type="button" data-set="v=xss">XSS</button>
          <button type="button" data-set="v=sql">SQL 注入</button>
          <button type="button" data-set="v=csrf">CSRF</button>
          <button type="button" data-set="v=brute">暴力登入</button>
          <button type="button" data-set="v=end">四種防法</button>
        </nav>
        {" "}
        <section data-if="v=trust">
          {" "}
          <div className="ttl">四招的共同點</div>
          <div className="card" data-k="t">
            <div className="big">網站太相信別人給的東西</div>
          </div>
          <div style={{ height: "8px" }} />
          <div className="col">
            <div className="card">輸入框打的字</div>
            <div className="card">網址上的參數</div>
            <div className="card">別的網站送過來的表單</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=xss">
          {" "}
          <div className="ttl">XSS：在留言裡塞程式</div>
          <div className="code" data-k="in">{"很好吃！<script&gt；把看的人的登入資訊寄給我</script>"}</div>
          <div className="col">
            <div className="card" data-k="run">每個打開這頁的客人，瀏覽器都把它當程式執行</div>
            <div className="card" data-k="def" data-if="x=1">
              <b>防法</b>
              ：留言一律當成文字顯示，不當成程式
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sql">
          {" "}
          <div className="ttl">SQL 注入：在輸入框裡寫指令</div>
          <div className="sub">SQL 是查資料庫的指令</div>
          <div className="code" data-k="in">{"Email 欄輸入：' OR '1'='1\nSELECT * FROM users\nWHERE email = '' OR '1'='1'"}</div>
          <div className="col">
            <div className="card" data-k="run">1 等於 1 永遠成立 → 用第一個帳號（常是管理員）登入</div>
            <div className="card" data-k="def" data-if="y=1">
              <b>防法</b>
              ：用參數帶入，輸入永遠只是資料
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=csrf">
          {" "}
          <div className="ttl">CSRF：借你的手</div>
          <div className="col">
            <div className="card" data-k="in">你登入了自己的網站，再去逛抽獎網站</div>
            <div className="card" data-k="run">抽獎網站暗藏表單，替你送出「把 Email 改成壞人的」</div>
            <div className="card" data-k="you">瀏覽器帶著登入狀態一起送，網站以為是你本人</div>
            <div className="card" data-k="def" data-if="z=1">
              <b>防法</b>
              ：重要表單附上一次性的權杖
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=brute">
          {" "}
          <div className="ttl">暴力登入：一直猜</div>
          <div className="code" data-k="in">{"123456 ✗　password ✗　qwerty ✗\niloveyou ✗　……每分鐘上萬次"}</div>
          <div className="col">
            <div className="card" data-k="run">簡單的密碼，幾分鐘就被猜中</div>
            <div className="card" data-k="def" data-if="w=1">
              <b>防法</b>
              ：失敗太多次就暫停，再提供兩步驟驗證
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">四招，四種固定的防法</div>
          <table>
            <tbody>
              <tr data-k="e1">
                <td>
                  <b>XSS</b>
                </td>
                <td>當文字顯示</td>
              </tr>
              <tr data-k="e2">
                <td>
                  <b>SQL 注入</b>
                </td>
                <td>用參數帶入</td>
              </tr>
              <tr data-k="e3">
                <td>
                  <b>CSRF</b>
                </td>
                <td>一次性權杖</td>
              </tr>
              <tr data-k="e4">
                <td>
                  <b>暴力登入</b>
                </td>
                <td>限制次數</td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="proof">逐項檢查，而且證明真的擋得住</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=trust" />
          <button data-set="hi=t" />
          <button data-set="v=xss" />
          <button data-set="hi=in" />
          <button data-set="hi=run" />
          <button data-set="x=1" />
          <button data-set="hi=def" />
          <button data-set="v=sql" />
          <button data-set="y=1" />
          <button data-set="v=csrf" />
          <button data-set="hi=you" />
          <button data-set="z=1" />
          <button data-set="v=brute" />
          <button data-set="w=1" />
          <button data-set="v=end" />
          <button data-set="hi=proof" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
