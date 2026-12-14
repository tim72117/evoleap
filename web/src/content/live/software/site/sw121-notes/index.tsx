// sw121-notes:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小森烘焙 老闆"
export { css }

export default function Sw121Notes() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">待確認的問題</div>
        </div>
        {" "}
        <div className="notes">
          <div className="note" id="note1">沒來取貨怎麼辦？</div>
          <div className="note" id="note2">通知用簡訊還是 LINE？</div>
          <div className="note" id="note3">每個時段幾筆？</div>
          <div className="note" id="note4">蛋糕上限誰調整？</div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
