// web02-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "cafe 資料夾"
export { css, js }

export default function Web02Files() {
  return (
    <>
      {" "}
      <div className="page" data-file="html" data-hl="none">
        {" "}
        <div className="tabs">
          <button type="button" className="ft t-html" data-set="file=html hl=none">index.html</button>
          <button type="button" className="ft t-css" data-set="file=css hl=none">styles.css</button>
          <button type="button" className="ft t-js" data-set="file=js hl=none">script.js</button>
        </div>
        {" "}
        <div className="role r-html">HTML：有什麼</div>
        <div className="role r-css">CSS：長什麼樣</div>
        <div className="role r-js">JavaScript：會做什麼</div>
        {" "}
        <pre className="code c-html">
          <span className="ln ">{"<title>小森咖啡</title>"}</span>
          <span className="ln ">{"<header>"}</span>
          <span className="ln title">{"  <p class=\"brand\">小森咖啡</p>"}</span>
          <span className="ln count">{"  <p class=\"cart\">購物車 <span id=\"count\">0</span></p>"}</span>
          <span className="ln ">{"</header>"}</span>
          <span className="ln ">{"<main>"}</span>
          <span className="ln ">{"  <div class=\"photo\">☕</div>"}</span>
          <span className="ln ">{"  <h2>今天的手沖咖啡</h2>"}</span>
          <span className="ln ">{"  <p>衣索比亞淺焙，帶一點花香與柑橘的酸。</p>"}</span>
          <span className="ln ">{"  <p class=\"price\">NT$ 150</p>"}</span>
          <span className="ln btn">{"  <button id=\"add\">加入購物車</button>"}</span>
          <span className="ln ">{"  <p id=\"toast\" hidden>已加入購物車</p>"}</span>
          <span className="ln ">{"</main>"}</span>
        </pre>
        <pre className="code c-css">
          <span className="ln ">{"body {"}</span>
          <span className="ln ">{"  margin: 0;"}</span>
          <span className="ln ">{"  font-family: sans-serif;"}</span>
          <span className="ln ">{"  background: #f7f1e8;"}</span>
          <span className="ln ">{"  color: #3b2a1e;"}</span>
          <span className="ln ">{"}"}</span>
          <span className="ln ">{"header {"}</span>
          <span className="ln ">{"  display: flex;"}</span>
          <span className="ln ">{"  justify-content: space-between;"}</span>
          <span className="ln ">{"  padding: 0 32px;"}</span>
          <span className="ln ">{"  background: #3b2a1e;"}</span>
          <span className="ln ">{"  color: #fff;"}</span>
          <span className="ln ">{"}"}</span>
          <span className="ln ">{"main {"}</span>
          <span className="ln ">{"  max-width: 480px;"}</span>
          <span className="ln ">{"  margin: 32px auto;"}</span>
          <span className="ln ">{"  text-align: center;"}</span>
          <span className="ln ">{"}"}</span>
          <span className="ln ">{".photo {"}</span>
          <span className="ln ">{"  font-size: 96px;"}</span>
          <span className="ln ">{"  background: #ead9c2;"}</span>
          <span className="ln ">{"  border-radius: 16px;"}</span>
          <span className="ln ">{"}"}</span>
          <span className="ln ">{".price { font-weight: bold; }"}</span>
          <span className="ln btn">{"button {"}</span>
          <span className="ln btn">{"  padding: 12px 40px;"}</span>
          <span className="ln btn">{"  border: 0;"}</span>
          <span className="ln btn">{"  background: #2f7d4f;"}</span>
          <span className="ln btn">{"  border-radius: 999px;"}</span>
          <span className="ln btn">{"  color: #fff;"}</span>
          <span className="ln btn">{"  font-size: 18px;"}</span>
          <span className="ln btn">{"}"}</span>
          <span className="ln ">{"#toast { color: #2f7d4f; }"}</span>
        </pre>
        <pre className="code c-js">
          <span className="ln ">const add = document.getElementById('add');</span>
          <span className="ln ">const count = document.getElementById('count');</span>
          <span className="ln ">const toast = document.getElementById('toast');</span>
          <span className="ln ">{" "}</span>
          <span className="ln click">{"add.addEventListener('click', () => {"}</span>
          <span className="ln click">{"  count.textContent = Number(count.textContent) + 1;"}</span>
          <span className="ln click">{"  toast.hidden = false;"}</span>
          <span className="ln click">{"});"}</span>
        </pre>
        {" "}
        <div hidden>
          <button data-set="file=html hl=btn" />
          <button data-set="file=css hl=btn" />
          <button data-set="file=js hl=click" />
          <button data-set="file=html hl=count" />
          <button data-set="file=html hl=none" />
          <button data-set="file=css hl=none" />
          <button data-set="file=js hl=none" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
