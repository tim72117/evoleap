// fs16-2a-preview:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙 · 新菜單"
export { css, js }

export default function Fs162aPreview() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="hd">
            <b>小森烘焙</b>
            <span>本週商品　預約流程</span>
          </div>
          <div className="hero">
            <div className="ttl">每天現烤的手作麵包</div>
            <div className="muted">先預約，再來取貨，新鮮不用排隊。</div>
          </div>
          {" "}
          <div className="grid" data-k="products">
            <div className="card">
              奶油可頌
              <br />
              NT$ 55
            </div>
            <div className="card">
              鄉村酸種
              <br />
              NT$ 160
            </div>
            <div className="card">
              核桃法棍
              <br />
              NT$ 90
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=products" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
