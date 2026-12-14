// fs14-4k-weight:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網頁有多重"
export { css, js }

export default function Fs144kWeight() {
  return (
    <>
      {" "}
      <div className="page" data-v="wait" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=wait">客人</button>
          <button type="button" data-set="v=score">分數</button>
          <button type="button" data-set="v=size">重量</button>
          <button type="button" data-set="v=road">載入</button>
          <button type="button" data-set="v=why">原因</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=wait">
          {" "}
          <div className="ttl">網頁為什麼慢？</div>
          <div className="msg me" data-if="n=1|2">客人（捷運上，用手機）：怎麼還是白的……算了，我去別家買。</div>
          <div className="card" data-k="move" data-if="n=2">
            打開網頁 = 把一堆檔案從伺服器搬到客人手機上
            <div className="big">東西越重，搬越久</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=score">
          {" "}
          <div className="ttl">首頁的健康檢查</div>
          <div className="sub">Lighthouse：瀏覽器內建的檢查工具</div>
          <div className="card mid" data-k="sc">
            <div className="num">38</div>
            <div>效能分數（滿分 100）</div>
          </div>
          <div className="card" data-k="lcp">
            {"最大的內容要等 "}
            <b>6.2 秒</b>
            {" 才出現"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=size">
          {" "}
          <div className="ttl">這一頁要下載 6.1 MB</div>
          <div className="col">
            <div className="bar" data-k="hero">
              <span>首頁大圖</span>
              <i style={{ width: "58%" }} />
              <em>4.8 MB</em>
            </div>
            <div className="bar">
              <span>三種字型</span>
              <i style={{ width: "9%" }} />
              <em>620 KB</em>
            </div>
            <div className="bar">
              <span>app.js</span>
              <i style={{ width: "6%" }} />
              <em>380 KB</em>
            </div>
            <div className="bar">
              <span>12 張商品圖</span>
              <i style={{ width: "4%" }} />
              <em>240 KB</em>
            </div>
            <div className="bar" data-k="css">
              <span>styles.css</span>
              <i style={{ width: "1%" }} />
              <em>40 KB</em>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=road">
          {" "}
          <div className="ttl">畫面怎麼一塊塊出現(4G)</div>
          <div className="sub">0 秒 ——— 6 秒</div>
          <div className="col">
            <div className="bar">
              <span>HTML</span>
              <div className="tl">
                <i style={{ left: "0%", width: "4%" }} />
              </div>
            </div>
            <div className="bar">
              <span>CSS、字型</span>
              <div className="tl">
                <i style={{ left: "4%", width: "16%" }} />
              </div>
            </div>
            <div className="bar">
              <span>app.js</span>
              <div className="tl">
                <i style={{ left: "4%", width: "12%" }} />
              </div>
            </div>
            <div className="bar" data-k="long">
              <span>首頁大圖</span>
              <div className="tl">
                <i style={{ left: "6%", width: "94%" }} />
              </div>
            </div>
          </div>
          <div className="card" data-k="empty">客人前幾秒看到的：一個空空的首頁</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">網頁慢的三個常見原因</div>
          <div className="col">
            <div className="card" data-k="r1">
              <b>圖片太大</b>
              <div className="muted">縮小並轉成 webp</div>
            </div>
            <div className="card" data-k="r2">
              <b>一次載入太多</b>
              <div className="muted">畫面下方的圖，捲到再載</div>
            </div>
            <div className="card" data-k="r3">
              <b>用不到的程式和字型</b>
              <div className="muted">拿掉</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">看網頁快不快</div>
          <div className="card" data-k="all">
            <div className="big">看分數 · 秤重量 · 找最長的那條</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=wait" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=move" />
          <button data-set="v=score" />
          <button data-set="hi=sc" />
          <button data-set="hi=lcp" />
          <button data-set="v=size" />
          <button data-set="hi=hero" />
          <button data-set="v=road" />
          <button data-set="hi=empty" />
          <button data-set="hi=long" />
          <button data-set="v=why" />
          <button data-set="hi=r1" />
          <button data-set="hi=r2" />
          <button data-set="hi=r3" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="hi=css" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
