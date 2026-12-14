// fs30-3a-shop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙 商品"
export { css, js }

export default function Fs303aShop() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-r="0" data-buy="0">
        {" "}
        <nav>
          <button type="button" data-set="v=p">商品</button>
          <button type="button" data-set="v=list">清單</button>
        </nav>
        {" "}
        <section data-if="v=p">
          {" "}
          <div data-if="r=0">
            <div className="shop r0">
              {" "}
              <div className="item">
                <b>伯爵茶蛋糕（6 吋）</b>
                <p>伯爵茶香、鮮奶油</p>
                <div className="price" data-k="price">NT$ 680 元</div>
                <button className="chip" data-k="buy1" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
              <div className="item">
                <b>原味司康</b>
                <p>外酥內軟，附果醬與奶油霜，一盒六顆</p>
                <div className="price">NT$ 300 元</div>
                <button className="chip" data-k="buy2" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
            </div>
          </div>
          <div data-if="r=1">
            <div className="shop r1">
              {" "}
              <div className="item">
                <b>伯爵茶蛋糕（6 吋）</b>
                <p>伯爵茶香、鮮奶油</p>
                <div className="price" data-k="price">NT$ 680 元</div>
                <button className="chip" data-k="buy1" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
              <div className="item">
                <b>原味司康</b>
                <p>外酥內軟，附果醬與奶油霜，一盒六顆</p>
                <div className="price">NT$ 300 元</div>
                <button className="chip" data-k="buy2" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
            </div>
          </div>
          <div data-if="r=2|3">
            <div className="shop r2">
              {" "}
              <div className="item">
                <b>伯爵茶蛋糕（6 吋）</b>
                <p>伯爵茶香、鮮奶油</p>
                <div className="price" data-k="price">NT$ 680 元</div>
                <button className="chip" data-k="buy1" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
              <div className="item">
                <b>原味司康</b>
                <p>外酥內軟，附果醬與奶油霜，一盒六顆</p>
                <div className="price">NT$ 300 元</div>
                <button className="chip" data-k="buy2" data-set="buy=1">加入購物車</button>
              </div>
              {" "}
            </div>
          </div>
          {" "}
          <div className="code" data-k="err" data-if="r=0|1|2 buy=1">{"Uncaught TypeError: cart.add is not a function\n    at buy.js:14"}</div>
          {" "}
          <div className="card" data-k="done" data-if="r=3 buy=1">✓ 已加入購物車</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">docs/feedback.md</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="l1">1. 一輪只講一件事，加一句「其他不要動」</div>
            {" "}
            <div className="card" data-k="l2">2. 畫面問題：附截圖，寫出寬度</div>
            {" "}
            <div className="card" data-k="l3">3. 錯誤：整段原文貼上</div>
            {" "}
            <div className="card" data-k="l4">4. 說期待：「希望……」＋看得到的結果</div>
            {" "}
            <div className="card" data-k="l5">5. 三輪沒好：請它停下來整理</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=p" />
          <button data-set="hi=price" />
          <button data-set="hi=buy1" />
          <button data-set="buy=1" />
          <button data-set="hi=err" />
          <button data-set="buy=0" />
          <button data-set="r=1" />
          <button data-set="r=2" />
          <button data-set="hi=buy2" />
          <button data-set="r=3" />
          <button data-set="hi=done" />
          <button data-set="v=list" />
          <button data-set="hi=l1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
