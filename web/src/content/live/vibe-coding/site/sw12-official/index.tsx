// sw12-official:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Claude 下載"
export { css, js }

export default function Sw12Official() {
  return (
    <>
      {" "}
      <header className="nav">
        {" "}
        <span className="brand">Claude</span>
        {" "}
        <span className="links">
          <b>下載</b>
        </span>
        {" "}
      </header>
      {" "}
      <main className="hero">
        {" "}
        <h1>下載 Claude 桌面版</h1>
        {" "}
        <p className="lead">Claude Code 在 Claude 桌面版的「Code」分頁。</p>
        {" "}
        <div className="btns">
          {" "}
          <div className="btn" id="dl">下載桌面版</div>
          {" "}
        </div>
        {" "}
        <p className="os">Windows（x64／ARM64）、macOS（universal）　·　用 Anthropic 帳號登入　·　Code 分頁需付費方案</p>
        {" "}
        <p className="saved" id="saved">已開始下載：Claude 安裝檔</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
