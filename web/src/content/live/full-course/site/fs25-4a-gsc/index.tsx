// fs25-4a-gsc:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "搜尋主控台"
export { css, js }

export default function Fs254aGsc() {
  return (
    <>
      {" "}
      <div className="page" data-v="v" data-hi="none" data-o="0">
        {" "}
        <section data-if="v=v">
          {" "}
          <div className="ttl">擁有權驗證</div>
          <div className="sub">komori-bakery.example</div>
          {" "}
          <div className="code">site-verification=k7Qm2xR9aLw4</div>
          {" "}
          <div className="chips mt">
            <button className="btn" id="verify" data-set="o=1">驗證</button>
          </div>
          {" "}
          <div className="card" data-k="vok" data-if="o=1">
            <span className="tag g">✓ 已驗證擁有權</span>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=v" />
          <button data-set="hi=vok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
