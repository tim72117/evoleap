// fs8-1a-flow:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "請求流程圖"
export { css, js }

export default function Fs81aFlow() {
  return (
    <>
      {" "}
      <div className="page" data-v="seq" data-hi="none">
        {" "}
        <section data-if="v=seq">
          {" "}
          <div className="muted mono">docs/request-flow.md</div>
          <div className="ttl">小森烘焙的請求流程圖</div>
          <div className="nodes">
            <div className="node" data-k="b">
              瀏覽器
              <small />
            </div>
            <div className="node" data-k="sv">
              伺服器
              <small />
            </div>
            <div className="node" data-k="db">
              資料庫
              <small />
            </div>
          </div>
          <div className="line ok" data-k="m1">
            <span className="who">瀏覽器 → 伺服器</span>
            <br />
            {"GET /　→ "}
            <b>200</b>
            {" 首頁"}
          </div>
          <div className="line ok" data-k="m2">
            <span className="who">瀏覽器 → 伺服器 → 資料庫</span>
            <br />
            {"GET /api/menu　→ "}
            <b>200</b>
            {" 商品清單"}
          </div>
          <div className="line ok" data-k="m3">
            <span className="who">瀏覽器 → 伺服器 → 資料庫</span>
            <br />
            {"POST /api/orders（帶資料）　→ "}
            <b>201</b>
            {" 建立成功"}
          </div>
          <div className="line bad" data-k="m4">
            <span className="who">瀏覽器 → 伺服器</span>
            <br />
            {"GET /api/orders/me（沒登入）　→ "}
            <b>401</b>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=seq" />
          <button data-set="hi=m2" />
          <button data-set="hi=m4" />
          <button data-set="hi=m3" />
          <button data-set="hi=m1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
