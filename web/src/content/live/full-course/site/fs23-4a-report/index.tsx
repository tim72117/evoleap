// fs23-4a-report:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "三個營運問題"
export { css, js }

export default function Fs234aReport() {
  return (
    <>
      {" "}
      <div className="page" data-v="r" data-hi="none">
        {" "}
        <section data-if="v=r">
          {" "}
          <div className="sub">reports/questions-2026-11</div>
          {" "}
          <div className="card" data-k="q1">
            <b>Q1 哪個商品賣最好？</b>
            <br />
            草莓蛋糕 268 個，占營收 24%
            <br />
            <span className="muted">依據：訂單資料庫，只算已付款</span>
          </div>
          {" "}
          <div className="card mt" data-k="q2">
            <b>Q2 客人從哪裡來？</b>
            <br />
            Instagram 41%、Google 33%、直接輸入 18%
            <br />
            <span className="muted">限制：GA4 約少記 17%，看比例可以，不當精確人數</span>
          </div>
          {" "}
          <div className="card mt" data-k="q3">
            <b>Q3 週末比平日多嗎？</b>
            <br />
            週末 47 筆、平日 31 筆（約 1.5 倍）
            <br />
            <span className="muted">依據：最近 8 週，排除中秋節前一週</span>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=r" />
          <button data-set="hi=q2" />
          <button data-set="hi=q3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
