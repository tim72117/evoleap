// sw63-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw63-map"
export { css, js }

export default function Sw63Map() {
  return (
    <>
      {" "}
      <div className="wrap" data-s="0">
        <h1>誰在用這些檔案（引用）</h1>
        <div className="row r0">
          <b>index.html</b>
          <i>用到</i>
          <div>
            <span className="chip css">style.css</span>
            <span className="chip">photo.jpg</span>
          </div>
        </div>
        <div className="row r1">
          <b>about.html</b>
          <i>用到</i>
          <div>
            <span className="chip css">style.css</span>
            <span className="chip">photo.jpg</span>
          </div>
        </div>
        <div className="row r2">
          <b>projects.html</b>
          <i>用到</i>
          <div>
            <span className="chip css">style.css</span>
            <span className="chip">projects.json</span>
          </div>
        </div>
        <div className="row r3">
          <b>style.css</b>
          <i>用到</i>
          <div>
            <span className="chip">bg.svg</span>
          </div>
        </div>
        <div className="row r4">
          <b>projects.json</b>
          <i>用到</i>
          <div>
            <span className="chip">cover-1.jpg</span>
            <span className="chip">cover-2.jpg</span>
          </div>
        </div>
        <div className="note">style.css 搬到 assets/，但引用沒改：三個頁面都找不到樣式</div>
        <div className="btns">
          <button id="move">只搬 style.css，不改引用</button>
        </div>
      </div>
      {" "}
    </>
  )
}
