// fs8-2a-menu:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙"
export { css, js }

export default function Fs82aMenu() {
  return (
    <>
      {" "}
      <div className="page" data-v="home" data-hi="none" data-st="err">
        {" "}
        <section data-if="v=home">
          {" "}
          <div className="ttl">本週商品</div>
          <div className="card" data-k="err" data-if="st=err">
            <span className="tag r">404</span>
            {" 讀不到商品資料"}
          </div>
          <div className="col">
            <div className="card" data-if="st=ok" data-k="item">可頌　NT$ 65</div>
            <div className="card" data-if="st=ok" data-k="item">肉桂捲　NT$ 80</div>
            <div className="card" data-if="st=ok" data-k="item">鄉村麵包　NT$ 120</div>
          </div>
          <div className="muted" data-k="src" data-if="st=ok" style={{ marginTop: "8px" }}>資料來源：GET /api/menu → 200</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=home" />
          <button data-set="hi=err" />
          <button data-set="st=ok" />
          <button data-set="hi=item" />
          <button data-set="hi=src" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
