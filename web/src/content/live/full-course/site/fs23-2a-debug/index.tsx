// fs23-2a-debug:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "偵錯檢視"
export { css, js }

export default function Fs232aDebug() {
  return (
    <>
      {" "}
      <div className="page" data-v="r1" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=r1">第一次</button>
          <button type="button" data-set="v=r2">第二次</button>
          <button type="button" data-set="v=fun">漏斗</button>
        </nav>
        {" "}
        <section data-if="v=r1">
          {" "}
          <div className="sub">偵錯檢視 · 你的手機</div>
          <div className="row" data-k="a">
            <span>
              <span className="muted">15:02:01</span>
              {" "}
              <span className="mono">page_view</span>
            </span>
            <span>/</span>
          </div>
          <div className="row" data-k="a">
            <span>
              <span className="muted">15:02:09</span>
              {" "}
              <span className="mono">view_item</span>
            </span>
            <span>草莓蛋糕</span>
          </div>
          <div className="row" data-k="a">
            <span>
              <span className="muted">15:02:15</span>
              {" "}
              <span className="mono">add_to_cart</span>
            </span>
            <span>× 1</span>
          </div>
          <div className="row" data-k="dup">
            <span>
              <span className="muted">15:02:22</span>
              {" "}
              <span className="mono">begin_checkout</span>
            </span>
            <span>NT$580</span>
          </div>
          <div className="row" data-k="dup">
            <span>
              <span className="muted">15:02:22</span>
              {" "}
              <span className="mono">begin_checkout</span>
            </span>
            <span>
              <span className="tag r">重複</span>
            </span>
          </div>
          <div className="row" data-k="miss">
            <span>
              <span className="muted">15:03:05</span>
              {" "}
              <span className="mono">purchase</span>
            </span>
            <span>
              <span className="tag r">沒有收到</span>
            </span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=r2">
          {" "}
          <div className="sub">偵錯檢視 · 你的手機</div>
          <div className="row" data-k="ok">
            <span>
              <span className="muted">15:21:40</span>
              {" "}
              <span className="mono">page_view</span>
            </span>
            <span>✓ 1</span>
          </div>
          <div className="row" data-k="ok">
            <span>
              <span className="muted">15:21:47</span>
              {" "}
              <span className="mono">view_item</span>
            </span>
            <span>✓ 1</span>
          </div>
          <div className="row" data-k="ok">
            <span>
              <span className="muted">15:21:52</span>
              {" "}
              <span className="mono">add_to_cart</span>
            </span>
            <span>✓ 1</span>
          </div>
          <div className="row" data-k="ok">
            <span>
              <span className="muted">15:21:58</span>
              {" "}
              <span className="mono">begin_checkout</span>
            </span>
            <span>✓ 1</span>
          </div>
          <div className="row" data-k="ok">
            <span>
              <span className="muted">15:22:41</span>
              {" "}
              <span className="mono">purchase</span>
            </span>
            <span>✓ 1 · 訂單 T-1093</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fun">
          {" "}
          <div className="ttl">進站到完成訂單</div>
          <div className="sub">測試資料</div>
          <div className="row">
            <span className="mono">page_view</span>
            <span>
              <b>2</b>
            </span>
          </div>
          <div className="row">
            <span className="mono">view_item</span>
            <span>
              <b>2</b>
            </span>
          </div>
          <div className="row">
            <span className="mono">add_to_cart</span>
            <span>
              <b>2</b>
            </span>
          </div>
          <div className="row">
            <span className="mono">begin_checkout</span>
            <span>
              <b>2</b>
            </span>
          </div>
          <div className="row">
            <span className="mono">purchase</span>
            <span>
              <b>2</b>
            </span>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=r1" />
          <button data-set="hi=dup" />
          <button data-set="hi=miss" />
          <button data-set="v=r2" />
          <button data-set="hi=ok" />
          <button data-set="v=fun" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
