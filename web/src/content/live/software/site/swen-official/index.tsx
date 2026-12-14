// swen-official:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Download Claude"
export { css, js }

export default function SwenOfficial() {
  return (
    <>
      {" "}
      <header className="nav">
        {" "}
        <span className="brand">Claude</span>
        {" "}
        <span className="links">
          <b>Download</b>
        </span>
        {" "}
      </header>
      {" "}
      <main className="hero">
        {" "}
        <h1>Download Claude for desktop</h1>
        {" "}
        <p className="lead">Claude Code lives in the "Code" tab of the Claude desktop app.</p>
        {" "}
        <div className="btns">
          {" "}
          <div className="btn" id="dl">Download</div>
          {" "}
        </div>
        {" "}
        <p className="os">Windows (x64 / ARM64), macOS (universal) · Sign in with your Anthropic account · The Code tab needs a paid plan</p>
        {" "}
        <p className="saved" id="saved">Download started: Claude installer</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
