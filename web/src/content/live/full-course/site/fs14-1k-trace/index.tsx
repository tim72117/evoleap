// fs14-1k-trace:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "讀一個錯誤"
export { css, js }

export default function Fs141kTrace() {
  return (
    <>
      {" "}
      <div className="page" data-v="red" data-hi="none" data-c="0" data-p="0" data-e="none">
        {" "}
        <nav>
          <button type="button" data-set="v=red">紅字</button>
          <button type="button" data-set="v=full">完整錯誤</button>
          <button type="button" data-set="v=plates">一疊盤子</button>
          <button type="button" data-set="v=types">三種錯誤</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=red">
          {" "}
          <div className="ttl">你按下結帳，什麼事都沒發生</div>
          <div className="sub">開發者工具 · Console（網頁的訊息區）</div>
          <div className="chips" data-if="c=0">
            <button className="chip" data-set="c=1">按結帳</button>
          </div>
          {" "}
          <div className="card con" data-k="line" data-if="c=1">
            {"✗ Uncaught TypeError: Cannot read properties of undefined (reading 'price') "}
            <span className="muted">total.js:12</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=full">
          {" "}
          <div className="ttl">伺服器上記下的完整錯誤</div>
          <div className="code err">
            <div data-k="type">
              <b className="red">TypeError</b>
              <span data-if="p=1|2|3">:</span>
            </div>
            <div data-k="msg">Cannot read properties of undefined (reading 'price')</div>
            {"\n"}
            <div data-k="stack" data-if="p=2|3">
              <div data-k="f1">{"  at itemTotal (src/cart/total.js:12:24)"}</div>
              <div className="lib">{"  at Array.map (<anonymous>)"}</div>
              <div>{"  at cartTotal (src/cart/total.js:5:22)"}</div>
              <div>{"  at checkout (src/routes/checkout.js:31:17)"}</div>
              <div className="lib" data-k="lib">{"  at Layer.handle (node_modules/express/…)"}</div>
            </div>
          </div>
          <div className="card" data-if="e=type">
            <b>TypeError</b>
            ：拿東西的方式不對
          </div>
          <div className="card" data-if="e=msg">
            {"讀不到 "}
            <b>undefined</b>
            （不存在的東西）的 price：有一個商品不存在，程式卻想拿它的價格
          </div>
          <div className="card" data-if="e=stack">
            <b>堆疊追蹤</b>
            ：記錄程式怎麼一路走到出事的地方
          </div>
          <div className="card" data-if="e=file">
            <b>total.js:12:24</b>
            {" = 檔名：行號：第幾個字"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=plates">
          {" "}
          <div className="ttl">由下往上讀，就是發生的順序</div>
          <div className="col">
            <div className="card pl" data-k="top">④ itemTotal：算小計時出事</div>
            <div className="card pl">③ cartTotal：一個個算商品小計</div>
            <div className="card pl">② checkout：結帳，先算總金額</div>
            <div className="card pl" data-k="bottom">① 網站收到「結帳」的請求</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=types">
          {" "}
          <div className="ttl">最常見的三種錯誤類型</div>
          <div className="sub">看類型就能猜到大方向</div>
          <div className="col">
            <div className="card" data-k="t1">
              <b>TypeError</b>
              <div>拿的東西不存在或不對</div>
            </div>
            <div className="card" data-k="t2">
              <b>ReferenceError</b>
              <div>用了沒定義的名字（常常是打錯字）</div>
            </div>
            <div className="card" data-k="t3">
              <b>SyntaxError</b>
              <div>程式的文法寫錯，例如少了括號</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">讀錯誤三步驟</div>
          <div className="col">
            <div className="card" data-k="a">1. 第一行：發生什麼事</div>
            <div className="card" data-k="b">2. 由下往上：怎麼走到這裡</div>
            <div className="card" data-k="c">3. 找自己的檔案和行號</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=red" />
          <button data-set="c=1" />
          <button data-set="hi=line" />
          <button data-set="v=full" />
          <button data-set="e=type" />
          <button data-set="hi=type" />
          <button data-set="p=1" />
          <button data-set="e=msg" />
          <button data-set="hi=msg" />
          <button data-set="p=2" />
          <button data-set="e=stack" />
          <button data-set="hi=stack" />
          <button data-set="v=plates" />
          <button data-set="hi=bottom" />
          <button data-set="hi=top" />
          <button data-set="p=3" />
          <button data-set="hi=lib" />
          <button data-set="e=file" />
          <button data-set="hi=f1" />
          <button data-set="v=types" />
          <button data-set="hi=t1" />
          <button data-set="hi=t2" />
          <button data-set="hi=t3" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
