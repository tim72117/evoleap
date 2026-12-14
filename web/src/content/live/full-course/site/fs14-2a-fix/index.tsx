// fs14-2a-fix:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "手工皂 · 小森選物"
export { css, js }

export default function Fs142aFix() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="hd">
            <b>小森選物</b>
            <span data-k="cart">
              {"🛒 購物車 "}
              <em data-if="n=0">0</em>
              <em data-if="n=1">1</em>
              <em data-if="n=2">2</em>
            </span>
          </div>
          {" "}
          <div className="card">
            <div className="pic" />
            <div className="ttl">手工皂（薰衣草）</div>
            <div className="big">NT$ 280</div>
            <div className="muted">每塊約 100 公克，冷製手工製作。</div>
            <div className="chips" style={{ margin: "8px 0 0" }}>
              <button className="chip" data-set="n=1" data-if="n=0">加入購物車</button>
              <button className="chip" data-set="n=2" data-if="n=1|2">加入購物車</button>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=cart" />
          <button data-set="n=2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
