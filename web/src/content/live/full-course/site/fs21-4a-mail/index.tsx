// fs21-4a-mail:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "收件匣"
export { css, js }

export default function Fs214aMail() {
  return (
    <>
      {" "}
      <div className="page" data-v="mail" data-hi="none" data-r="0">
        {" "}
        <section data-if="v=mail">
          {" "}
          <div className="ttl">收件匣</div>
          <div className="card s muted" data-if="r=0">還沒有新信</div>
          <div className="card s" data-k="mail" data-if="r=1">
            <div className="muted">shop 排程任務・每日營運摘要・11/09</div>
            <b>👍 昨天一切正常：37 筆訂單，比上週一多 6 筆。</b>
            <br />
            訂單 37 ▲6　營收 $21,460 ▲12%
            <br />
            訪客 1,204 持平　錯誤 6 ▼206
            <br />
            <br />
            <b>需要你處理</b>
            <br />
            {"確認信寄送逾時 5 次 → "}
            <u>看紀錄</u>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=mail" />
          <button data-set="r=1" />
          <button data-set="hi=mail" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
