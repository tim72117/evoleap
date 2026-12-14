// fs14-3a-fixed:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森選物"
export { css, js }

export default function Fs143aFixed() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-m="0" data-z="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="phone">
            <div className="hd">
              <b>小森選物</b>
              <span data-k="menu">分類 ▾</span>
            </div>
            <div className="drop" data-if="m=1">手工皂 · 蠟燭 · 杯墊</div>
            {" "}
            <div className="promo">
              <span>全館八折</span>
              <i className="big44" data-k="x">×</i>
            </div>
            <div className="fit" data-k="ban">冬季新品：手工皂禮盒、香氛蠟燭、木質杯墊，限量 50 組</div>
            <div className="subf" data-if="z=0" data-k="mail">
              訂閱新品通知
              <input placeholder="你的 Email" />
            </div>
            <div className="subf zoom" data-if="z=1">
              訂閱新品通知
              <input placeholder="你的 Email" />
            </div>
            <div className="three">
              <div>手工皂</div>
              <div>蠟燭</div>
              <div>杯墊</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=menu" />
          <button data-set="m=1" />
          <button data-set="m=0" />
          <button data-set="z=1" />
          <button data-set="z=0" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
