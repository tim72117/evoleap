// fs28-1a-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "栗子季"
export { css, js }

export default function Fs281aPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-fix="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="phone">
            <div className="hd">小森烘焙</div>
            <div className="it">
              <b>栗子季開賣</b>
              <br />
              每天限量 40 個，週六起
              <br />
              栗子可頌 NT$75　奶油可頌 NT$65
            </div>
            {" "}
            <div className="cta" data-k="cta" data-if="fix=0">立即預約</div>
            <div className="cta big" data-k="cta" data-if="fix=1">立即預約</div>
            <div className="cta big" data-k="cta" data-if="fix=2">立即預約</div>
            {" "}
            <div className="ck" data-k="ck" data-if="fix=0|1">
              {"本網站使用 Cookie 改善體驗。 "}
              <u>好</u>
            </div>
            <div className="ck top" data-k="ck" data-if="fix=2">
              {"本網站使用 Cookie 改善體驗。 "}
              <u>好</u>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=p" />
          <button data-set="hi=ck" />
          <button data-set="fix=1" />
          <button data-set="fix=2" />
          <button data-set="hi=cta" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
