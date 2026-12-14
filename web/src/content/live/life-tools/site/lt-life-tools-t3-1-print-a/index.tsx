// lt-life-tools-t3-1-print-a:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "列印"
export { css, js }

export default function LtLifeToolsT31PrintA() {
  return (
    <>
      {" "}
      <div id="app" data-v="a">
        {" "}
        <div className="preview" id="preview" />
        {" "}
        <aside className="panel">
          {" "}
          <div className="ph">列印</div>
          {" "}
          <div className="pc" id="pages">共 2 頁</div>
          {" "}
          <div className="field">
            <span>目的地</span>
            <button className="sel" id="dest">印表機</button>
          </div>
          {" "}
          <div className="field">
            <span>頁數</span>
            <span className="sel">全部</span>
          </div>
          {" "}
          <div className="field">
            <span>縮放</span>
            <span className="sel">100%（實際大小）</span>
          </div>
          {" "}
          <div className="field">
            <span>紙張</span>
            <span className="sel">A4</span>
          </div>
          {" "}
          <div className="acts">
            <button className="btn ghost">取消</button>
            <button className="btn" id="go">列印</button>
          </div>
          {" "}
          <div className="toast" id="toast">已儲存：讀書會名牌.pdf</div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
    </>
  )
}
