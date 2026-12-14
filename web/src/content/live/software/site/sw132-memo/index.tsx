// sw132-memo:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "我的便條"
export { css, js }

export default function Sw132Memo() {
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
          <div className="note" id="note1" data-show="1">第 2 版：分組名稱統一</div>
          <div className="note" id="note2" data-show="2">驗收條件要能答是／否</div>
        </div>
        {" "}
        <div className="msgs" />
        {" "}
      </div>
      {" "}
    </>
  )
}
