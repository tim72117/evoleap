// fs29-1a-order:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "線上訂購"
export { css, js }

export default function Fs291aOrder() {
  return (
    <>
      {" "}
      <div className="page" data-v="order" data-hi="none" data-d="0">
        {" "}
        <nav>
          <button type="button" data-set="v=order">訂購頁</button>
          <button type="button" data-set="v=tpl">任務範本</button>
        </nav>
        {" "}
        <section data-if="v=order">
          {" "}
          <div className="ttl">小森烘焙 線上訂購</div>
          <div data-if="d=0">
            <label className="f">
              姓名
              <input defaultValue="王小明" />
            </label>
            <label className="f">
              品項
              <input defaultValue="原味司康 × 6" />
            </label>
            <button className="btn o" data-set="d=1">送出訂單</button>
          </div>
          <div className="card good" data-k="done" data-if="d=1">
            <b>已送出！</b>
            訂單編號 A-0412
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tpl">
          {" "}
          <div className="sub url">docs/task-template.md</div>
          <div className="col">
            <div className="card " data-k="t1">
              <b>要做什麼</b>
            </div>
            <div className="card " data-k="t2">
              <b>完成條件</b>
              （AI 自己能檢查）
              <div className="muted">測試 · 網址 · 畫面</div>
            </div>
            <div className="card " data-k="t3">
              <b>回報時附上</b>
              三項的結果
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=order" />
          <button data-set="d=1" />
          <button data-set="hi=done" />
          <button data-set="v=tpl" />
          <button data-set="hi=t2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
