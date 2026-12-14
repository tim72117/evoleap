// fs29-4a-menu:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "手機選單"
export { css, js }

export default function Fs294aMenu() {
  return (
    <>
      {" "}
      <div className="page" data-v="phone" data-hi="none" data-fix="0" data-o="0" data-tap="0">
        {" "}
        <nav>
          <button type="button" data-set="v=phone">手機畫面</button>
          <button type="button" data-set="v=doc">處理清單</button>
        </nav>
        {" "}
        <section data-if="v=phone">
          {" "}
          <div data-if="fix=0">
            <div className="phone">
              <div className="bar">
                <b>小森烘焙</b>
                <button className="menu" data-k="btn" data-set="tap=1">選單</button>
              </div>
              <p>
                今天的麵包
                <br />
                伯爵茶蛋糕、原味司康、肉桂捲
              </p>
              <div className="nav" data-if="o=1">商品　訂購　營業時間</div>
              <div className="promo" data-k="promo" data-if="fix=0" />
            </div>
          </div>
          <div data-if="fix=1">
            <div className="phone">
              <div className="bar">
                <b>小森烘焙</b>
                <button className="menu" data-k="btn" data-set="o=1">選單</button>
              </div>
              <p>
                今天的麵包
                <br />
                伯爵茶蛋糕、原味司康、肉桂捲
              </p>
              <div className="nav" data-if="o=1">商品　訂購　營業時間</div>
              <div className="promo" data-k="promo" data-if="fix=0" />
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=doc">
          {" "}
          <div className="sub url">docs/when-stuck.md</div>
          <div className="col">
            <div className="card " data-k="d0">訊號：同一招試兩次、越改越多、說「應該」</div>
            <div className="card " data-k="d1">1 停：不要再改檔案</div>
            <div className="card " data-k="d2">2 列出已確定／不確定</div>
            <div className="card " data-k="d3">3 換方法：先找證據再改</div>
            <div className="card " data-k="d4">4 縮小問題、還原亂試的修改</div>
            <div className="card " data-k="d5">5 還是不行：寫摘要，開新對話</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=phone" />
          <button data-set="hi=promo" />
          <button data-set="tap=1" />
          <button data-set="fix=1" />
          <button data-set="o=1" />
          <button data-set="hi=btn" />
          <button data-set="v=doc" />
          <button data-set="hi=d0" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
