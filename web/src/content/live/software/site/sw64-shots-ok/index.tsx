// sw64-shots-ok:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "截圖 · 逐頁檢查"
export { css, js }

export default function Sw64ShotsOk() {
  return (
    <>
      {" "}
      <div className="wrap fixed">
        {" "}
        <h1>screenshots/：每一頁的截圖</h1>
        {" "}
        <p className="muted">AI 用瀏覽器自動化工具依序打開每一頁、截圖，並記下 Console 的訊息。點一張看報告。</p>
        {" "}
        <div className="grid">
          {" "}
          <button className="shot" id="shot-index">
            <div className="cap">
              <span>index.html</span>
              <span>首頁</span>
            </div>
            {" "}
            <div className="mini">
              <div className="mnav">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="hero plain">
                <div className="face" />
                <div className="lines">
                  <i />
                  <i />
                </div>
              </div>
              <div className="rows">
                <i />
                <i />
                <i />
              </div>
            </div>
            {" "}
            <div className="report">
              <span className="ok">✓ Console 沒有錯誤 · 3 個連結都打得開</span>
            </div>
          </button>
          {" "}
          <button className="shot bad" id="shot-about">
            <div className="cap">
              <span>about.html</span>
              <span>關於我</span>
            </div>
            {" "}
            <div className="mini">
              <div className="mnav">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="hero nobg">
                <div className="face" />
                <div className="lines">
                  <i />
                  <i />
                </div>
              </div>
              <div className="rows">
                <i />
                <i />
                <i />
              </div>
            </div>
            {" "}
            <div className="report">
              <span className="err">✕ GET /assets/assets/images/bg.svg 404 (Not Found)</span>
              <span className="ok fixok">✓ Console 沒有錯誤 · 背景圖正常</span>
            </div>
          </button>
          {" "}
          <button className="shot" id="shot-projects">
            <div className="cap">
              <span>projects.html</span>
              <span>作品</span>
            </div>
            {" "}
            <div className="mini">
              <div className="mnav">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="cards">
                <b />
                <b />
              </div>
              <div className="rows">
                <i />
                <i />
              </div>
            </div>
            {" "}
            <div className="report">
              <span className="ok">✓ Console 沒有錯誤 · 2 張封面正常</span>
            </div>
          </button>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
