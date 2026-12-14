// fs8-1k-flow:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "點一下按鈕之後"
export { css, js }

export default function Fs81kFlow() {
  return (
    <>
      {" "}
      <div className="page" data-v="cafe" data-hi="none" data-c="0" data-w="0" data-api="no" data-code="200">
        {" "}
        <nav>
          <button type="button" data-set="v=cafe">餐廳</button>
          <button type="button" data-set="v=web">換成網站</button>
          <button type="button" data-set="v=method">方法</button>
          <button type="button" data-set="v=status">狀態碼</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=cafe">
          {" "}
          <div className="ttl">先想像一間餐廳</div>
          <div className="nodes">
            <div className="node" data-k="guest">
              客人
              <small>坐在外場</small>
            </div>
            <div className="node" data-k="waiter">
              服務生
              <small>收單、送餐</small>
            </div>
            <div className="node" data-k="kitchen">
              廚房
              <small>照單做菜</small>
            </div>
            <div className="node" data-k="fridge">
              冰箱
              <small>放食材</small>
            </div>
          </div>
          <div className="line " data-k="c1" data-if="c=1|2|3|4">
            <span className="who">客人 → 服務生</span>
            我要看菜單
          </div>
          <div className="line " data-k="c2" data-if="c=2|3|4">
            <span className="who">服務生 → 廚房</span>
            一號桌要菜單
          </div>
          <div className="line key" data-k="c3" data-if="c=3|4">
            <span className="who">廚房 ⇄ 冰箱</span>
            今天有什麼？可頌、肉桂捲
          </div>
          <div className="line ok" data-k="c4" data-if="c=4">
            <span className="who">廚房 → 服務生 → 客人</span>
            菜單送到
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=web">
          {" "}
          <div className="ttl">換成網站</div>
          <div className="nodes">
            <div className="node" data-k="browser">
              瀏覽器
              <small>前端</small>
            </div>
            <div className="node" data-k="server">
              伺服器
              <small>後端</small>
            </div>
            <div className="node" data-k="db">
              資料庫
              <small>存資料</small>
            </div>
          </div>
          <div className="card" data-k="api" data-if="api=yes" style={{ marginBottom: "8px" }}>
            <b>API</b>
            ：前後端約好的「怎麼點、會拿到什麼」
          </div>
          <div className="line " data-k="w1" data-if="w=1|2|3">
            <span className="who">瀏覽器 → 伺服器</span>
            <b>GET</b>
            {" /api/menu（我要拿資料）"}
          </div>
          <div className="line key" data-k="w2" data-if="w=2|3">
            <span className="who">伺服器 ⇄ 資料庫</span>
            查商品，拿到 3 筆
          </div>
          <div className="line ok" data-k="w3" data-if="w=3">
            <span className="who">伺服器 → 瀏覽器</span>
            <b>200 OK</b>
            ＋商品清單
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=method">
          {" "}
          <div className="ttl">方法：要做什麼</div>
          <div className="sub">方法說「做什麼」，網址說「對哪一筆」</div>
          <div className="col">
            <div className="card" data-k="get">
              <b>GET</b>
              {" /api/menu　拿資料"}
            </div>
            <div className="card" data-k="post">
              <b>POST</b>
              {" /api/orders　新增一筆（送出訂單）"}
            </div>
            <div className="card" data-k="patch">
              <b>PATCH</b>
              {" /api/orders/42　修改一部分（改取貨時間）"}
            </div>
            <div className="card" data-k="delete">
              <b>DELETE</b>
              {" /api/orders/42　刪除（取消訂單）"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=status">
          {" "}
          <div className="ttl">回應的第一行：狀態碼</div>
          <div className="sub">2 開頭成功　4 開頭請求有問題　5 開頭伺服器出錯</div>
          <div className="chips">
            <button className="chip" data-set="c=200">200</button>
            <button className="chip" data-set="c=201">201</button>
            <button className="chip" data-set="c=400">400</button>
            <button className="chip" data-set="c=401">401</button>
            <button className="chip" data-set="c=404">404</button>
            <button className="chip" data-set="c=500">500</button>
          </div>
          <div className="card" data-k="code" data-if="c=200">
            <div className="big">200　成功</div>
            <div className="muted">資料在這裡</div>
          </div>
          <div className="card" data-k="code" data-if="c=201">
            <div className="big">201　建立成功</div>
            <div className="muted">多了一筆新資料，例如訂單送出成功</div>
          </div>
          <div className="card" data-k="code" data-if="c=400">
            <div className="big">400　請求有問題</div>
            <div className="muted">送來的資料不對</div>
          </div>
          <div className="card" data-k="code" data-if="c=401">
            <div className="big">401　沒登入</div>
            <div className="muted">沒登入，或通行證無效</div>
          </div>
          <div className="card" data-k="code" data-if="c=404">
            <div className="big">404　找不到</div>
            <div className="muted">沒有這個網址，常常是打錯</div>
          </div>
          <div className="card" data-k="code" data-if="c=500">
            <div className="big">500　伺服器出錯</div>
            <div className="muted">後端的程式自己出錯了</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="flow">前端送出請求 → 後端照規則處理 → 需要時查資料庫 → 回應送回來</div>
            <div className="card" data-k="m">方法：GET 拿、POST 新增、PATCH 修改、DELETE 刪除</div>
            <div className="card" data-k="st">狀態碼：2xx 成功、4xx 請求問題、5xx 伺服器出錯</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="c=1" />
          <button data-set="hi=c1" />
          <button data-set="c=2" />
          <button data-set="hi=c2" />
          <button data-set="c=3" />
          <button data-set="hi=c3" />
          <button data-set="c=4" />
          <button data-set="hi=c4" />
          <button data-set="v=web" />
          <button data-set="hi=browser" />
          <button data-set="hi=server" />
          <button data-set="hi=db" />
          <button data-set="api=yes" />
          <button data-set="hi=api" />
          <button data-set="w=1" />
          <button data-set="hi=w1" />
          <button data-set="w=2" />
          <button data-set="hi=w2" />
          <button data-set="w=3" />
          <button data-set="hi=w3" />
          <button data-set="v=method" />
          <button data-set="hi=post" />
          <button data-set="hi=patch" />
          <button data-set="hi=delete" />
          <button data-set="hi=get" />
          <button data-set="v=status" />
          <button data-set="c=200" />
          <button data-set="c=201" />
          <button data-set="c=401" />
          <button data-set="c=404" />
          <button data-set="c=500" />
          <button data-set="c=400" />
          <button data-set="hi=code" />
          <button data-set="v=end" />
          <button data-set="hi=flow" />
          <button data-set="hi=st" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
