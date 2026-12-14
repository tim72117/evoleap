// sw133-memo:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "我的便條"
export { css, js }

export default function Sw133Memo() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">我的便條</div>
          <button className="btn" id="next">記一句</button>
        </div>
        {" "}
        <div className="notes">
          <div className="note" id="note1" data-show="1">表格 → 試算表：每次複製貼上</div>
          <div className="note" id="note2" data-show="2">工作項目 → 工作清單：一項一項建</div>
          <div className="note" id="note3" data-show="3">這些之後交給程式</div>
        </div>
        {" "}
        <div className="msgs" />
        {" "}
      </div>
      {" "}
    </>
  )
}
