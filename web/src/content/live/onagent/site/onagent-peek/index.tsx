// onagent-peek:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Acme 沙龍預約"
export { css, js }

export default function OnagentPeek() {
  return (
    <>
      {" "}
      <nav className="tabs">
        <button type="button" id="tab-app" className="on">完成品</button>
        <button type="button" id="tab-peek">幕後</button>
        <button type="button" id="tab-code">程式</button>
      </nav>
      {" "}
      <div className="wrap" id="view-app">
        {" "}
        <section className="card" id="calendar">
          {" "}
          <div className="head">
            <b>Acme 沙龍預約</b>
            <span className="legend">
              <span>
                <i style={{ background: "#2f8a53" }} />
                Amy
              </span>
              <span>
                <i style={{ background: "#3f7cc9" }} />
                Jordan
              </span>
              <span>
                <i style={{ background: "#c9578f" }} />
                Priya
              </span>
            </span>
          </div>
          {" "}
          <table>
            <thead id="days" />
            <tbody id="week" />
          </table>
          {" "}
        </section>
        {" "}
        <section className="card chat" id="chat">
          {" "}
          <header>
            客服
            <small>模擬，沒有連到真的 AI</small>
          </header>
          {" "}
          <div className="thread" id="thread" />
          {" "}
          <div className="chips">
            <button type="button" id="q-wed">Amy 星期三有空嗎？</button>
            <button type="button" id="q-tue">Amy 星期二有空嗎？</button>
            <button type="button" id="q-book">幫我訂</button>
            <button type="button" id="q-mine">我有哪些預約？</button>
            <button type="button" id="q-cancel">取消</button>
          </div>
          {" "}
          <button type="button" className="again" id="again">重新開始</button>
          {" "}
        </section>
        {" "}
      </div>
      {" "}
      <div className="page" id="view-peek" hidden>
        {" "}
        <p className="hint">客人看不到的工具呼叫，在這裡全部攤開。</p>
        {" "}
        <div id="log" />
        {" "}
      </div>
      {" "}
      <div className="page" id="view-code" hidden>
        {" "}
        <div className="subs">
          <button type="button" id="sec-tool" className="on">工具定義</button>
          <button type="button" id="sec-handler">前端 handler</button>
          <button type="button" id="sec-steps">onagent 步驟</button>
        </div>
        {" "}
        <div className="src" id="src-tool">
          {" "}
          <div className="subs marks">
            <button type="button" id="mk-name">name 名稱</button>
            <button type="button" id="mk-description">description 描述</button>
            <button type="button" id="mk-parameters">parameters 參數</button>
          </div>
          {" "}
          <p className="hint">support-app-tools.yaml（節錄）</p>
          {" "}
          <pre>
            <span data-part="name">name: check_availability</span>
            <span data-part="description">{"description: >\n  Looks up which appointment slots are open or already booked. Call\n  this whenever the visitor asks about a stylist's availability,\n  what times are open, or wants to see the schedule — not for\n  questions unrelated to booking. …"}</span>
            <span>kind: query</span>
            <span data-part="parameters">{"parameters:\n  type: object\n  properties:\n    date:\n      type: string\n      description: >\n        Optional. An exact date, as YYYY-MM-DD, to narrow the search\n        to just that day — …\n    stylist:\n      type: string\n      description: >\n        Optional. A stylist's name (e.g. \"Amy\") to narrow the search\n        to just their slots. …"}</span>
          </pre>
          {" "}
        </div>
        {" "}
        <div className="src" id="src-handler" hidden>
          <p className="hint">SupportDemo.tsx（節錄，中文註解是本課加的）</p>
          <pre>{"const bridge = new AgentBridge({\n  url: WS_URL, appId: APP_ID, apiKey: API_KEY, …\n  tools: [\n    defineTool(\n      'check_availability',\n      (raw) => {            // 檢查參數\n        const args = raw as { date?: unknown; stylist?: unknown }\n        …\n        return { date: dateMatch?.isoDate, stylist: stylistMatch }\n      },\n      ({ date, stylist }) => {   // 在頁面上執行\n        const days = date\n          ? weekRef.current.filter((d) => d.isoDate === date)\n          : weekRef.current\n        const slots = …\n        const result = { slots }\n        …\n        return result\n      },\n    ),\n    …\n  ],\n})\n…\nbridge.prompt(text)"}</pre>
        </div>
        {" "}
        <div className="src" id="src-steps" hidden>
          <p className="hint">用 onagent CLI 做自己的版本</p>
          <ol>
            <li>
              <b>安裝 CLI</b>
              <code>npx claude-skill-onagent</code>
              <small>執行檔放在技能資料夾的 bin/，不在 PATH；下面的 onagent 換成那個路徑</small>
            </li>
            <li>
              <b>登入</b>
              <code>onagent login --web</code>
              <small>在瀏覽器登入你的帳號</small>
            </li>
            <li>
              <b>建立 app</b>
              <code>{"onagent app create <appId>"}</code>
              <small>你的軟體在 onagent 上的身分</small>
            </li>
            <li>
              <b>推上工具</b>
              <code>{"onagent tool create <appId> <tool.yaml>"}</code>
              <small>一個檔案描述一個工具</small>
            </li>
            <li>
              <b>發 API key</b>
              <code>{"onagent key issue <appId>"}</code>
              <small>明文只顯示一次，要收好</small>
            </li>
            <li>
              <b>設定 origin</b>
              <code>{"onagent app origin set <appId> <origin>"}</code>
              <small>沒設定，連線會被拒絕</small>
            </li>
          </ol>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
