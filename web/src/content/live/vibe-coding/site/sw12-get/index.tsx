// sw12-get:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "下載 Claude 桌面版"
export { css, js }

export default function Sw12Get() {
  return (
    <>
      {" "}
      <div className="page" id="page" data-bw-stage="search" data-v="search" data-bw-url="搜尋：Claude 桌面版 下載">
        {" "}
        <section className="v-search">
          {" "}
          <header className="top">
            {" "}
            <span className="logo">搜尋</span>
            {" "}
            <div className="box">
              Claude 桌面版 下載
              <span className="mag">⌕</span>
            </div>
            {" "}
          </header>
          {" "}
          <main className="results">
            {" "}
            <p className="count">約 1,240,000 項結果</p>
            {" "}
            <div className="hit ad" id="ad1">
              {" "}
              <p className="src">
                <span className="tag">贊助</span>
                claude-desktop-fast.xyz
              </p>
              {" "}
              <h3>Claude 桌面版 免費下載・極速安裝版</h3>
              {" "}
              <p className="desc">免登入、免設定，一鍵取得完整版！已有 10 萬人下載，立即開始使用。</p>
              {" "}
            </div>
            {" "}
            <div className="hit ad" id="ad2">
              {" "}
              <p className="src">
                <span className="tag">贊助</span>
                free-claude-tools.click
              </p>
              {" "}
              <h3>Claude 桌面版 繁中破解版｜免登入懶人包</h3>
              {" "}
              <p className="desc">整合多款 AI 工具，下載後直接執行安裝檔即可。</p>
              {" "}
            </div>
            {" "}
            <div className="hit official" id="official">
              {" "}
              <p className="src">
                <span className="site">官方網站</span>
                claude.com › download
              </p>
              {" "}
              <h3>下載 Claude｜桌面版</h3>
              {" "}
              <p className="desc">支援 macOS 與 Windows。下載後用你自己的帳號登入；會動手的助手在 Code 分頁。</p>
              {" "}
            </div>
            {" "}
            <div className="hit">
              {" "}
              <p className="src">tech-news.example</p>
              {" "}
              <h3>Claude 桌面版怎麼用？三種形式比一比</h3>
              {" "}
              <p className="desc">網頁聊天、編輯器補全、會動手的代理，差在哪裡……</p>
              {" "}
            </div>
            {" "}
          </main>
          {" "}
        </section>
        {" "}
        <section className="v-dl">
          {" "}
          <header className="nav">
            {" "}
            <span className="brand">
              <i className="spark" />
              Claude
            </span>
            {" "}
            <span className="links">
              <b>下載</b>
              <span>產品</span>
              <span>說明文件</span>
              <span>價格</span>
            </span>
            {" "}
          </header>
          {" "}
          <main className="hero">
            {" "}
            <p className="eyebrow">桌面版</p>
            {" "}
            <h1>下載 Claude 桌面版</h1>
            {" "}
            <p className="lead">會動手的那一種，在桌面版的「Code」分頁。</p>
            {" "}
            <div className="btns">
              {" "}
              <div className="btn" id="dl">下載桌面版</div>
              {" "}
            </div>
            {" "}
            <p className="os">Windows（x64／ARM64）、macOS（universal）　·　用你自己的帳號登入　·　Code 分頁需付費方案</p>
            {" "}
            <p className="saved" id="saved">已開始下載：安裝檔</p>
            {" "}
            <p className="demo">示意畫面，不是官方網站的版面；實際內容以網址列的官方網站為準。</p>
            {" "}
          </main>
          {" "}
        </section>
        {" "}
        <section className="v-login">
          {" "}
          <main className="card">
            {" "}
            <span className="brand">
              <i className="spark" />
              Claude
            </span>
            {" "}
            <div className="form">
              {" "}
              <h2>登入你的帳號</h2>
              {" "}
              <p className="field">you@example.com</p>
              {" "}
              <p className="field">••••••••••</p>
              {" "}
              <div className="btn">登入</div>
              {" "}
              <p className="demo">示意畫面。密碼只在官方登入頁自己輸入。</p>
              {" "}
            </div>
            {" "}
            <div className="ok">
              {" "}
              <h2>✓ 登入成功</h2>
              {" "}
              <p>you@example.com</p>
              {" "}
              <p className="demo">回到 Claude 桌面版繼續。</p>
              {" "}
            </div>
            {" "}
          </main>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button id="login-show" />
          <button id="login-ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
