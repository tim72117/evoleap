// launch12-lock:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網址的鎖頭"
export { css, js }

export default function Launch12Lock() {
  return (
    <>
      {" "}
      <main className="lk">
        {" "}
        <h1>網址的鎖頭</h1>
        {" "}
        <p className="lead">點一個網址，看看路上偷看的人看到什麼。</p>
        {" "}
        <section className="picks">
          {" "}
          <button type="button" className="pick" id="pHttp" data-k="http">
            <span className="u">http://xiaosen-bakery.example/</span>
            <small>沒加密</small>
          </button>
          {" "}
          <button type="button" className="pick" id="pHttps" data-k="https">
            <span className="u">https://xiaosen-bakery.example/</span>
            <small>有加密</small>
          </button>
          {" "}
          <button type="button" className="pick" id="pExpired" data-k="expired">
            <span className="u">https://old-shop.example/</span>
            <small>憑證過期</small>
          </button>
          {" "}
        </section>
        {" "}
        <section className="gh" id="gh">
          {" "}
          <div className="gh-t">
            {"GitHub Pages 設定 · 自訂網域 "}
            <b>xiaosen-bakery.example</b>
          </div>
          {" "}
          <label className="gh-c">
            <input type="checkbox" id="enf" disabled />
            {" Enforce HTTPS（強制 HTTPS）"}
          </label>
          {" "}
          <span className="gh-s" id="ghs" />
          {" "}
          <button type="button" className="gh-b" id="certWait">快轉：等憑證發下來</button>
          {" "}
        </section>
        {" "}
        <div className="addr" id="addr">
          <span className="ic" id="ic" />
          <span className="lab" id="lab" />
          <span className="url" id="url" />
        </div>
        {" "}
        <p className="note" id="note" />
        {" "}
        <section className="cols">
          {" "}
          <div className="card">
            {" "}
            <h2>路上偷看的人看到</h2>
            {" "}
            <pre id="sniff" />
            {" "}
          </div>
          {" "}
          <div className="card">
            {" "}
            <h2>網站的憑證（身分證）</h2>
            {" "}
            <p id="cert" />
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section className="route" id="route" hidden>
          {" "}
          <button type="button" className="go" id="go">送出請求，看網站怎麼回</button>
          {" "}
          <ol id="steps" />
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
