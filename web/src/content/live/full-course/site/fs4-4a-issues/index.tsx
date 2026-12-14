// fs4-4a-issues:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Issues · bakery-order"
export { css, js }

export default function Fs44aIssues() {
  return (
    <>
      {" "}
      <div className="page" data-v="i" data-hi="none">
        {" "}
        <section data-if="v=i">
          {" "}
          <div className="sub">xiaoan / bakery-order · Issues</div>
          {" "}
          <div className="muted">⊙ 6 Open　✓ 0 Closed　里程碑：v1 上線</div>
          {" "}
          <div className="col" data-k="list">
            <div className="card is" data-k="i1">
              <span className="tag g">⊙</span>
              {" "}
              <b>#1 建立專案骨架</b>
              {" "}
              <span className="muted">順序 1</span>
            </div>
            <div className="card is">
              <span className="tag g">⊙</span>
              {" "}
              <b>#2 首頁列出麵包</b>
              {" "}
              <span className="muted">等 #1</span>
            </div>
            <div className="card is">
              <span className="tag g">⊙</span>
              {" "}
              <b>#3 選數量與取貨時間</b>
              {" "}
              <span className="muted">等 #2</span>
            </div>
            <div className="card is">
              <span className="tag g">⊙</span>
              {" "}
              <b>#4 送出訂單存進資料庫</b>
              {" "}
              <span className="muted">等 #3</span>
            </div>
            <div className="card is">
              <span className="tag g">⊙</span>
              {" "}
              <b>#5 店家看今天的訂單</b>
              {" "}
              <span className="muted">等 #4</span>
            </div>
            <div className="card is">
              <span className="tag g">⊙</span>
              {" "}
              <b>#6 部署上線</b>
              {" "}
              <span className="muted">#2 之後就能做</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=list" />
          <button data-set="hi=i1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
