// sfc103-console:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端主控台｜OAuth 用戶端"
export { css, js }

export default function Sfc103Console() {
  return (
    <>
      {" "}
      <header className="top">
        <div className="logo">
          <i />
          雲端主控台
        </div>
        <span className="proj">專案：bakery-site ▾</span>
        <span className="sp" />
        <span className="who">你的帳號 ▾</span>
      </header>
      {" "}
      <div className="app">
        {" "}
        <nav className="side">
          <a>總覽</a>
          <a>OAuth 同意畫面</a>
          <a className="on">憑證</a>
          <a>已啟用的 API</a>
        </nav>
        {" "}
        <main className="main">
          {" "}
          <div className="crumb muted">API 和服務 › 憑證</div>
          {" "}
          <div id="list">
            {" "}
            <h1>憑證</h1>
            {" "}
            <div className="card">
              <div className="lh">
                <span>OAuth 2.0 用戶端 ID</span>
                <button className="btn" id="new">＋ 建立憑證</button>
              </div>
              <p className="muted" id="none">目前沒有用戶端。</p>
            </div>
            {" "}
          </div>
          {" "}
          <div id="form" className="hide">
            {" "}
            <h1>建立 OAuth 用戶端 ID</h1>
            {" "}
            <div className="card f">
              {" "}
              <label htmlFor="type">應用程式類型</label>
              <select id="type">
                <option value="">請選擇</option>
                <option value="web">網頁應用程式</option>
                <option value="android">Android</option>
                <option value="ios">iOS</option>
              </select>
              {" "}
              <label htmlFor="cname">名稱</label>
              <input id="cname" placeholder="例如 bakery-web" />
              {" "}
              <label htmlFor="origin">已授權的 JavaScript 來源</label>
              <input id="origin" placeholder="https://…" />
              {" "}
              <label htmlFor="origin2">（第二個來源）</label>
              <input id="origin2" placeholder="http://localhost:5173" />
              {" "}
              <div style={{ marginTop: "14px" }}>
                <button className="btn" id="create">建立</button>
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div id="done" className="hide">
            {" "}
            <h1>已建立 OAuth 用戶端</h1>
            {" "}
            <div className="card ok">
              {" "}
              <div className="kv">
                <span>用戶端 ID</span>
                <b className="mono">1234-abcd.apps.googleusercontent.com</b>
              </div>
              {" "}
              <div className="kv">
                <span>已授權的來源</span>
                <b className="mono" id="orShow" />
              </div>
              {" "}
              <p className="muted">用戶端 ID 本來就會出現在網頁上，可以貼給 AI。這一頁不需要用戶端密碼。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </main>
        {" "}
      </div>
      {" "}
    </>
  )
}
