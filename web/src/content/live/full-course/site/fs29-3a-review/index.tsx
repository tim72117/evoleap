// fs29-3a-review:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "審查紀錄"
export { css, js }

export default function Fs293aReview() {
  return (
    <>
      {" "}
      <div className="page" data-v="sum" data-hi="none">
        {" "}
        <section data-if="v=sum">
          {" "}
          <div className="ttl">這次的審查</div>
          <div className="col">
            <div className="card bad" data-k="r1">第一輪：3 個問題（被濫用、算錯錢、可能小於 0）</div>
            <div className="card good" data-k="r2">修正：3 個測試先紅後綠，27 個測試全過</div>
            <div className="card " data-k="r3">第二輪：沒有問題，1 個建議記進 TODO.md</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=sum" />
          <button data-set="hi=r3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
