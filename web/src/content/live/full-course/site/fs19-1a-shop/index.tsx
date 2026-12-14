// fs19-1a-shop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙｜預約取貨"
export { css, js }

export default function Fs191aShop() {
  return (
    <>
      {" "}
      <div className="page" data-v="home" data-hi="none" data-o="0">
        {" "}
        <section data-if="v=home">
          {" "}
          <div className="ttl">小森烘焙</div>
          {" "}
          <div className="sub">每天現烤的手作麵包・先預約，再取貨</div>
          {" "}
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="card s">
              {"🥐 "}
              <b>奶油可頌</b>
              <div className="muted">NT$65</div>
            </div>
            <div className="card s">
              {"🍞 "}
              <b>鄉村酸種</b>
              <div className="muted">NT$180</div>
            </div>
            <div className="card s">
              {"🥖 "}
              <b>核桃法棍</b>
              <div className="muted">NT$90</div>
            </div>
            <div className="card s">
              {"🌀 "}
              <b>肉桂捲</b>
              <div className="muted">NT$75</div>
            </div>
          </div>
          {" "}
          <div className="chips" style={{ marginTop: "10px" }} data-if="o=0">
            <button className="btn" data-set="o=1">預約可頌 2 個</button>
          </div>
          {" "}
          <div className="card s bad" data-if="o=err" data-k="err" style={{ marginTop: "10px" }}>伺服器錯誤</div>
          {" "}
          <div className="card s ok" data-if="o=1" style={{ marginTop: "10px" }}>已送出預約：可頌 2 個</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=home" />
          <button data-set="o=err" />
          <button data-set="hi=err" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
