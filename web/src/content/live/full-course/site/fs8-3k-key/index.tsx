// fs8-3k-key:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "API 金鑰、用量與出錯"
export { css, js }

export default function Fs83kKey() {
  return (
    <>
      {" "}
      <div className="page" data-v="key" data-hi="none" data-k="0" data-p="0" data-h="0" data-d="up" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=key">金鑰</button>
          <button type="button" data-set="v=leak">偷懶</button>
          <button type="button" data-set="v=plan">用量</button>
          <button type="button" data-set="v=page">出錯</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=key">
          {" "}
          <div className="ttl">向天氣服務借資料</div>
          <div className="nodes">
            <div className="node" data-k="browser">
              瀏覽器
              <small />
            </div>
            <div className="node" data-k="server">
              你的伺服器
              <small>金鑰放這</small>
            </div>
            <div className="node" data-k="wx">
              天氣服務
              <small>別人的 API</small>
            </div>
          </div>
          <div className="line " data-k="k1" data-if="k=1|2|3|4|5">
            <span className="who">伺服器 → 天氣服務</span>
            GET /forecast?city=台北
          </div>
          <div className="line bad" data-k="k2" data-if="k=2|3|4|5">
            <span className="who">天氣服務 → 伺服器</span>
            <b>401</b>
            {" 沒有金鑰"}
          </div>
          <div className="line key" data-k="k3" data-if="k=3|4|5">
            <span className="who">伺服器</span>
            從 .env 讀出 API 金鑰，附在請求上
          </div>
          <div className="line ok" data-k="k4" data-if="k=4|5">
            <span className="who">天氣服務 → 伺服器</span>
            <b>200</b>
            {" 晴 28°C（記一次用量）"}
          </div>
          <div className="line ok" data-k="k5" data-if="k=5">
            <span className="who">伺服器 → 瀏覽器</span>
            推薦冰鎮檸檬塔
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=leak">
          {" "}
          <div className="ttl">讓瀏覽器直接帶金鑰去要？</div>
          <div className="nodes">
            <div className="node" data-k="b2">
              瀏覽器
              <small>帶著金鑰</small>
            </div>
            <div className="node" data-k="thief">
              陌生人
              <small>打開開發者工具</small>
            </div>
            <div className="node" data-k="wx2">
              天氣服務
              <small />
            </div>
          </div>
          <div className="line bad" data-k="p1" data-if="p=1|2|3">
            <span className="who">瀏覽器 → 天氣服務</span>
            金鑰被看光
          </div>
          <div className="line bad" data-k="p2" data-if="p=2|3">
            <span className="who">陌生人 → 天氣服務</span>
            複製金鑰，用你的額度
          </div>
          <div className="line ok" data-k="p3" data-if="p=3">
            <span className="who">結論</span>
            一律由伺服器代為請求
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=plan">
          {" "}
          <div className="ttl">天氣服務後台</div>
          <div className="sub">api.weather.example / 方案</div>
          <div className="card" data-k="plan">
            <b>免費方案</b>
            <div className="big">每天 1,000 次・每分鐘 60 次</div>
            <div className="muted">超過回 429：太多次了，等一下再來</div>
          </div>
          <div style={{ marginTop: "8px" }}>
            <div className="line " data-k="h1" data-if="h=1|2">
              <span className="who">第 1 位客人</span>
              伺服器問天氣服務，記 30 分鐘
            </div>
            <div className="line ok" data-k="h2" data-if="h=2">
              <span className="who">第 200 位客人</span>
              暫存還有效，直接回答，不多花用量
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=page">
          {" "}
          <div className="ttl">小森烘焙首頁</div>
          <div className="chips">
            <button className="chip" data-set="d=down">讓天氣服務沒回應</button>
            <button className="chip" data-set="d=up">恢復</button>
          </div>
          <div className="card" data-k="wxcard" data-if="d=up">
            今天晴 28°C，推薦
            <b>冰鎮檸檬塔</b>
          </div>
          <div className="card" data-k="fb" data-if="d=down">
            暫時拿不到天氣，今天推薦招牌
            <b>可頌</b>
          </div>
          <div className="card" data-k="order" style={{ marginTop: "8px" }}>線上訂購：照常可用</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">金鑰：只放伺服器</div>
            <div className="card" data-k="b">用量：看方案、做暫存</div>
            <div className="card" data-k="c">出錯：準備備案</div>
            <div className="card" data-k="d">401 沒帶或帶錯金鑰　429 太多次了</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">教學文章說</div>
          <div className="sub">你想在網頁上顯示地圖</div>
          <div className="code" data-k="q">
            <div>{"<script>"}</div>
            <div>{"  const API_KEY = \"貼進你的金鑰\""}</div>
            <div>{"</script>"}</div>
          </div>
          <div className="card" data-k="ans" data-if="a=yes" style={{ marginTop: "8px" }}>先查官方文件：可以公開的金鑰要在後台限制網域；不能公開的只放伺服器</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="k=1" />
          <button data-set="hi=k1" />
          <button data-set="k=2" />
          <button data-set="hi=k2" />
          <button data-set="k=3" />
          <button data-set="hi=k3" />
          <button data-set="k=4" />
          <button data-set="k=5" />
          <button data-set="hi=k4" />
          <button data-set="hi=server" />
          <button data-set="v=leak" />
          <button data-set="p=1" />
          <button data-set="hi=p1" />
          <button data-set="p=2" />
          <button data-set="hi=thief" />
          <button data-set="p=3" />
          <button data-set="hi=p3" />
          <button data-set="v=plan" />
          <button data-set="hi=plan" />
          <button data-set="h=1" />
          <button data-set="hi=h1" />
          <button data-set="h=2" />
          <button data-set="hi=h2" />
          <button data-set="v=page" />
          <button data-set="hi=wxcard" />
          <button data-set="d=down" />
          <button data-set="hi=fb" />
          <button data-set="hi=order" />
          <button data-set="d=up" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=c" />
          <button data-set="v=q" />
          <button data-set="hi=q" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
