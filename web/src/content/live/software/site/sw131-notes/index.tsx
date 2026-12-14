// sw131-notes:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "以前的筆記"
export { css, js }

export default function Sw131Notes() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">以前的筆記</div>
          <button className="btn" id="next">看下一步</button>
        </div>
        {" "}
        <div className="notes">
          <div className="note" id="note1" data-show="1">需求清單第 3 版</div>
          <div className="note" id="note2" data-show="1" data-hide="2">澄清問題：只問 3 題</div>
          <div className="note" id="note3" data-show="1">驗收條件要能打勾</div>
          <div className="note" id="note4" data-show="1">相依是 AI 推測的</div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
