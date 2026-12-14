// fs33-4a-compare:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩次用量比較"
export { css, js }

export default function Fs334aCompare() {
  return (
    <>
      {" "}
      <div className="page" data-v="c" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=c">
          {" "}
          <div className="ttl">同一類任務，兩種交代</div>
          {" "}
          <div className="sub">修好手機寬度的換行問題（數字為舉例）</div>
          {" "}
          <div className="col">
            <div className="card" data-k="first">
              <b>第一次：「網站怪怪的，幫我看看」</b>
              <div>找檔案 38 個・讀檔 24 個・來回 3 輪</div>
              <div>
                {"總用量 "}
                <b>100%</b>
              </div>
            </div>
            <div data-if="n=1">
              <div className="card" data-k="after">
                <b>第二次：指出檔案與完成條件</b>
                <div>找檔案 0 個・讀檔 1 個・來回 1 輪</div>
                <div>
                  {"總用量 "}
                  <b>約 20%</b>
                </div>
              </div>
            </div>
            <div className="card" data-k="tips" data-if="n=1">指出檔案・只貼關鍵錯誤・做完開新對話・講清楚完成條件</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=c" />
          <button data-set="hi=first" />
          <button data-set="n=1" />
          <button data-set="hi=after" />
          <button data-set="hi=tips" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
