// fs3-4a-fixed:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "預約取貨"
export { css, js }

export default function Fs34aFixed() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-p="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="card r">⚠ 這個視窗正由自動化工具控制</div>
          {" "}
          <div className="ttl">小森烘焙 · 預約取貨</div>
          {" "}
          <div className="card">取貨日期　11/15（六）</div>
          <div className="card" style={{ marginTop: "6px" }}>品項　可頌 × 4</div>
          {" "}
          <div className="chips" style={{ marginTop: "10px" }}>
            <button className="chip bk" id="book" data-set="p=1">預約</button>
          </div>
          <div className="card" data-if="p=1" data-k="result">
            <b>✓ 已送出預約</b>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=1" />
          <button data-set="hi=result" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
