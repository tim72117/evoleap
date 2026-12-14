// sfc231-ga:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分析工具 · 管理"
export { css, js }

export default function Sfc231Ga() {
  return (
    <>
      {" "}
      <div className="bar">
        <span className="lg">📈</span>
        流量分析後台
        <nav>
          <span id="tab-admin" className="on">管理</span>
          <span id="tab-rt">即時</span>
        </nav>
      </div>
      {" "}
      <div className="pg" id="pg" data-v="1">
        {" "}
        <section className="v v1">
          <h1>步驟 1　建立資源</h1>
          <p>「資源」是一個網站的數據要存放的地方。</p>
          {" "}
          <label>
            資源名稱
            <input id="prop-name" placeholder="例如 我的網站" />
          </label>
          {" "}
          <label>
            時區
            <select id="tz">
              <option>（請選擇）</option>
              <option value="tw">台灣 (GMT+8)</option>
            </select>
          </label>
          {" "}
          <label>
            幣別
            <select id="cur">
              <option>（請選擇）</option>
              <option value="twd">新台幣 TWD</option>
            </select>
          </label>
          {" "}
          <button className="primary" id="create">建立</button>
        </section>
        {" "}
        <section className="v v2">
          <h1>步驟 2　新增網站資料串流</h1>
          <p>告訴它要收集哪個網站的數據。</p>
          {" "}
          <label>
            網站網址
            <input id="stream-url" placeholder="https://" />
          </label>
          {" "}
          <button className="primary" id="stream-create">建立串流</button>
        </section>
        {" "}
        <section className="v v3">
          <h1>✓ 資料串流建好了</h1>
          <p>把「評估 ID」交給你的網站程式：</p>
          {" "}
          <div className="mid" id="mid">G-K7Q2M9XW4P</div>
          <p className="hint">評估 ID 本來就會出現在網頁原始碼裡，不是密碼。</p>
        </section>
        {" "}
        <section className="v v4">
          <h1>即時</h1>
          {" "}
          <div className="rt" id="rt">
            <div className="big">
              <span>過去 30 分鐘的使用者</span>
              <b>1</b>
            </div>
            {" "}
            <div className="pages">
              <h3>正在看的網頁</h3>
              <div className="pr">
                <span>/menu</span>
                <b>1</b>
              </div>
            </div>
            {" "}
            <div className="evs">
              <h3>事件</h3>
              <div className="pr">
                <span>page_view</span>
                <b>3</b>
              </div>
              <div className="pr">
                <span>scroll</span>
                <b>1</b>
              </div>
            </div>
          </div>
        </section>
        {" "}
      </div>
    </>
  )
}
