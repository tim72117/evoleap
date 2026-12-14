// fs10-2k-doors:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙會員"
export { css, js }

export default function Fs102kDoors() {
  return (
    <>
      {" "}
      <div className="page" data-v="reg" data-hi="none" data-r="0" data-l="0" data-o="0" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=reg">註冊</button>
          <button type="button" data-set="v=log">登入</button>
          <button type="button" data-set="v=out">登出</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=reg">
          {" "}
          <div className="ttl">第一扇門：註冊</div>
          <div className="field">
            <span className="muted">email</span>
            <div className="inp" data-if="r=0" />
            <div className="inp" data-if="r=1">an@example</div>
            <div className="inp" data-if="r=2|3">an@example.com</div>
            <div className="inp" data-if="r=4|5">mei@example.com</div>
          </div>
          <div className="field">
            <span className="muted">密碼</span>
            <div className="inp" data-if="r=0" />
            <div className="inp" data-if="r=1">•••（3 個字）</div>
            <div className="inp" data-if="r=2|3">••••••••••</div>
            <div className="inp" data-if="r=4|5">••••••••••••</div>
          </div>
          <div className="h" style={{ marginTop: "8px" }}>伺服器的檢查</div>
          <div className="line bad" data-k="chk" data-if="r=1">格式不對、密碼太短：直接擋下</div>
          <div className="line warn" data-k="chk" data-if="r=3">這個 email 已註冊過，請直接登入</div>
          <div className="line ok" data-k="chk" data-if="r=5">通過：密碼雜湊後才存、寄出驗證信</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=log">
          {" "}
          <div className="ttl">第二扇門：登入</div>
          <div className="field">
            <span className="muted">email</span>
            <div className="inp" data-if="l=0" />
            <div className="inp" data-if="l=1|2|3|4">an@example.com</div>
          </div>
          <div className="field">
            <span className="muted">密碼</span>
            <div className="inp" data-if="l=0" />
            <div className="inp" data-if="l=1|2">•••••••••••（打錯）</div>
            <div className="inp" data-if="l=3|4">•••••••••••</div>
          </div>
          <div className="h" style={{ marginTop: "8px" }}>伺服器的檢查</div>
          <div className="line bad" data-k="chk" data-if="l=2">畫面只顯示「帳號或密碼錯誤」；記一次失敗，太多次要等一下</div>
          <div className="line ok" data-k="chk" data-if="l=4">登入成功：換發新的號碼牌，cookie 設 HttpOnly</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=out">
          {" "}
          <div className="ttl">第三扇門：登出</div>
          <div className="card">an@example.com 已登入</div>
          <div className="chips" style={{ margin: "8px 0" }}>
            <button className="chip" data-set="o=1">登出</button>
          </div>
          <div className="line ok" data-k="chk" data-if="o=1">伺服器刪掉 session，不只是叫瀏覽器清 cookie</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">註冊：格式、重複、雜湊後才存</div>
            <div className="card" data-k="b">登入：模糊的錯誤訊息、限制次數、換新號碼牌</div>
            <div className="card" data-k="c">登出：伺服器作廢號碼牌</div>
            <div className="card" data-k="d">網頁檢查是方便，伺服器檢查才是把關</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">朋友說：</div>
          <div className="msg">網頁上已經檢查過 email 格式了，伺服器不用再檢查。</div>
          <div data-if="a=yes">
            <div className="nodes">
              <div className="node" data-k="who">
                有人
                <small>不經過網頁</small>
              </div>
              <div className="node" data-k="srv">
                伺服器
                <small>把關的地方</small>
              </div>
            </div>
            <div className="card" data-k="ans">直接送請求給伺服器，網頁的檢查就被繞過了</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=reg" />
          <button data-set="r=1" />
          <button data-set="hi=chk" />
          <button data-set="r=2" />
          <button data-set="r=3" />
          <button data-set="r=4" />
          <button data-set="r=5" />
          <button data-set="v=log" />
          <button data-set="l=1" />
          <button data-set="l=2" />
          <button data-set="l=3" />
          <button data-set="l=4" />
          <button data-set="v=out" />
          <button data-set="o=1" />
          <button data-set="v=end" />
          <button data-set="hi=d" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
          <button data-set="hi=srv" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
