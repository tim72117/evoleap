// fs8-2k-json:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一封請求、一封回應"
export { css, js }

export default function Fs82kJson() {
  return (
    <>
      {" "}
      <div className="page" data-v="req" data-hi="none" data-r="0" data-j="none" data-t="0" data-sum="no" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=req">請求</button>
          <button type="button" data-set="v=res">回應</button>
          <button type="button" data-set="v=json">JSON</button>
          <button type="button" data-set="v=route">路由</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=req">
          {" "}
          <div className="ttl">瀏覽器送出的請求</div>
          <div className="code" data-k="line1">
            <div>POST /api/orders HTTP/1.1</div>
          </div>
          <div data-if="r=1|2">
            <div className="code" data-k="hdr">
              <div>Host: bakery.example</div>
              <div>Content-Type: application/json</div>
            </div>
          </div>
          <div data-if="r=2">
            <div className="code" data-k="body">
              <div>{"{ \"item\": \"可頌\", \"qty\": 2 }"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=res">
          {" "}
          <div className="ttl">伺服器回的回應</div>
          <div className="code" data-k="status">
            <div>HTTP/1.1 201 Created</div>
          </div>
          <div className="code" data-k="rhdr">
            <div>Content-Type: application/json</div>
          </div>
          <div className="code" data-k="rbody">
            <div>{"{ \"id\": 42, \"status\": \"new\" }"}</div>
          </div>
          <div className="card" data-k="sum" data-if="sum=yes" style={{ marginTop: "8px" }}>請求＝方法＋網址＋內容　回應＝狀態碼＋內容</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=json">
          {" "}
          <div className="ttl">JSON：資料的寫法</div>
          <div className="chips">
            <button className="chip" data-set="j=obj">物件</button>
            <button className="chip" data-set="j=key">鍵</button>
            <button className="chip" data-set="j=val">值</button>
            <button className="chip" data-set="j=arr">陣列</button>
          </div>
          <div className="code" data-k="js">
            <div>{"{"}</div>
            <div>{"  \"name\": \"可頌\","}</div>
            <div>{"  \"price\": 65,"}</div>
            <div>{"  \"soldOut\": false,"}</div>
            <div>{"  \"tags\": [\"招牌\", \"早餐\"]"}</div>
            <div>{"}"}</div>
          </div>
          <div className="card" data-if="j=obj" style={{ marginTop: "8px" }}>
            <b>物件</b>
            ：大括號包起來的一包資料
          </div>
          <div className="card" data-if="j=key" style={{ marginTop: "8px" }}>
            <b>鍵</b>
            ：
            <span className="mono">"name"</span>
            ，像欄位名稱
          </div>
          <div className="card" data-if="j=val" style={{ marginTop: "8px" }}>
            <b>值</b>
            ：文字要加引號，數字和 true、false 不用
          </div>
          <div className="card" data-if="j=arr" style={{ marginTop: "8px" }}>
            <b>陣列</b>
            ：中括號放一串東西
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=route">
          {" "}
          <div className="ttl">路由：看方法和網址，分給誰</div>
          <table>
            <tbody>
              <tr>
                <th>方法＋網址</th>
                <th>交給</th>
              </tr>
              <tr data-k="rm">
                <td>GET /api/menu</td>
                <td>列出商品</td>
              </tr>
              <tr data-k="ro">
                <td>POST /api/orders</td>
                <td>建立訂單</td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: "10px" }}>
            <div className="line ok" data-k="t1" data-if="t=1|2|3">
              <span className="who">瀏覽器</span>
              {"GET /api/menu → 列出商品 → "}
              <b>200</b>
              {" [商品…]"}
            </div>
            <div className="line ok" data-k="t2" data-if="t=2|3">
              <span className="who">瀏覽器</span>
              {"POST /api/orders → 建立訂單 → "}
              <b>201</b>
              {" { id: 42 }"}
            </div>
            <div className="line bad" data-k="t3" data-if="t=3">
              <span className="who">瀏覽器</span>
              {"GET /api/menuu → 對照表裡沒有 → "}
              <b>404</b>
              {" Not Found"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">請求：方法＋網址＋內容</div>
            <div className="card" data-k="b">回應：狀態碼＋內容</div>
            <div className="card" data-k="c">JSON 用鍵和值寫資料</div>
            <div className="card" data-k="d">路由看方法和網址，交給對的程式</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">伺服器回的 JSON</div>
          <div className="code" data-k="q">
            <div>{"{ \"name\": \"可頌\" }"}</div>
          </div>
          <div className="sub" style={{ marginTop: "8px" }}>前端寫的是</div>
          <div className="code" data-k="want">
            <div>item.title</div>
          </div>
          <div className="card big" data-k="ans" data-if="a=yes" style={{ marginTop: "8px" }}>畫面是空白：沒有 title 這個鍵</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=line1" />
          <button data-set="r=1" />
          <button data-set="hi=hdr" />
          <button data-set="r=2" />
          <button data-set="hi=body" />
          <button data-set="v=res" />
          <button data-set="hi=status" />
          <button data-set="hi=rbody" />
          <button data-set="sum=yes" />
          <button data-set="hi=sum" />
          <button data-set="v=json" />
          <button data-set="hi=js" />
          <button data-set="j=obj" />
          <button data-set="j=key" />
          <button data-set="j=val" />
          <button data-set="j=arr" />
          <button data-set="v=route" />
          <button data-set="t=1" />
          <button data-set="hi=rm" />
          <button data-set="t=2" />
          <button data-set="hi=ro" />
          <button data-set="t=3" />
          <button data-set="hi=t3" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=c" />
          <button data-set="hi=d" />
          <button data-set="v=q" />
          <button data-set="hi=want" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
