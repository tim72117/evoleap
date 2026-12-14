// fs24-3a-faq:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "常見問題"
export { css, js }

export default function Fs243aFaq() {
  return (
    <>
      {" "}
      <div className="page" data-v="draft" data-hi="none">
        {" "}
        <section data-if="v=draft">
          {" "}
          <div className="ttl">常見問題</div>
          {" "}
          <div className="card">
            <b>可以幾點取貨？</b>
            <br />
            本店取貨時間為每日 10:00 至 19:00，敬請於預約時段前後 30 分鐘內蒞臨。
          </div>
          {" "}
          <div className="card mt" data-k="q4">
            <b>取消訂單可以退款嗎？</b>
            <br />
            於取貨日 1 日前申請取消者，本店將予以全額退款。
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=draft" />
          <button data-set="hi=q4" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
