// lp27-secret:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "資料庫和密鑰怎麼接"
export { css, js }

export default function Lp27Secret() {
  return (
    <>
      {" "}
      <div className="arch" id="arch" data-bw-stage="secret">
        {" "}
        <div className="secs">
          <button type="button" id="v-1" data-v="1">設定</button>
        </div>
        {" "}
        <p id="say">資料庫和密鑰怎麼接</p>
        {" "}
        <div className="stage">
          {" "}
          <svg className="wires" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path id="w-ask" className="ai" d="M12 21 L12 45" />
            <path id="w-y1" className="ai" d="M20 46 L42 21" />
            <path id="w-y2" className="ai" d="M22 50 L32 33 L78 33 L84 21" />
            <path id="w-tbl" className="ai" d="M14 8 L14 3 L85 3 L85 8" />
            <path id="w-report" className="ai" d="M12 21 L12 45" />
          </svg>
          {" "}
          <button type="button" className="node" id="n-ai" data-k="ai" style={{ left: "12%", top: "15%", width: "20%", "--c": "#25211e" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="8" width="16" height="11" rx="3" />
              <path d="M12 8V4M9 13h.01M15 13h.01M9 16h6M2 13v2M22 13v2" />
            </svg>
            <b>AI</b>
          </button>
          <button type="button" className="node" id="n-you" data-k="you" style={{ left: "12%", top: "52%", width: "20%", "--c": "#d97706" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1-4.500 4.500-6 8-6s7 1.500 8 6" />
            </svg>
            <b>你</b>
          </button>
          <button type="button" className="node" id="n-secret" data-k="secret" style={{ left: "50%", top: "15%", width: "32%", "--c": "#8b46c2" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="10" width="16" height="11" rx="2.500" />
              <path d="M8 10V7a4 4 0 018 0v3M12 14v3" />
            </svg>
            <b>Secret Manager</b>
          </button>
          <button type="button" className="node" id="n-sql" data-k="sql" style={{ left: "85%", top: "15%", width: "26%", "--c": "#1e8e5a" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="5.500" rx="7.500" ry="2.800" />
              <path d="M4.500 5.500v13c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800v-13M4.500 12c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800" />
            </svg>
            <b>Cloud SQL</b>
          </button>
          <span className="tag via" data-w="ask" data-gk="you" style={{ left: "12%", top: "33%" }}>請你做</span>
          <span className="tag via" data-w="ask" data-gk="ask" style={{ left: "12%", top: "33%" }}>問你</span>
          <span className="tag via" data-w="y1" style={{ left: "33%", top: "36%" }}>你放值</span>
          <span className="tag via" data-w="y2" style={{ left: "60%", top: "33%" }}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4" />
            </svg>
            MCP
          </span>
          <span className="tag via" data-w="tbl" style={{ left: "67%", top: "3%" }}>建資料表</span>
          <span className="tag via reply" data-w="report">驗過了・測試資料查得到</span>
          <i id="dot" />
          <i className="at" id="ok-sql" data-bw-signal="ok-sql" data-ok="sql" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="done-sql" data-ok="sql" data-still="" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="ok-tbl" data-bw-signal="ok-tbl" data-ok="tbl" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="done-tbl" data-ok="tbl" data-still="" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="s-1" data-s="1" style={{ left: "50%", top: "15%" }} />
          <i className="at" id="s-2" data-s="2" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="s-3" data-s="3" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="s-4" data-s="4" style={{ left: "12%", top: "52%" }} />
          {" "}
          <i className="at" data-bw-signal="ai-work" data-ai="work" />
          <i className="at" data-bw-signal="ai-ask" data-ai="ask" />
          <i className="at" data-bw-signal="ai-stop" data-ai="stop" />
          <i className="at" data-bw-signal="term-done" data-term="" />
          {" "}
          <i className="at" data-bw-signal="go" data-go="" />
          {" "}
          <div id="acts">
            <button type="button" id="gate" data-gate="">
              <span className="g-you">我做好了</span>
              <span className="g-ask">
                <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 12V5.500a1.500 1.500 0 013 0V11V4a1.500 1.500 0 013 0v7V5.500a1.500 1.500 0 013 0V13V9a1.500 1.500 0 013 0v5c0 4-2.500 7-7 7-3 0-4.500-1.500-6-4l-2.500-4a1.500 1.500 0 012.500-1.500z" />
                </svg>
                允許
              </span>
            </button>
            <button type="button" id="cmd" data-key="" data-bw-press="et:pane:term">到終端機</button>
            <button type="button" id="ask" data-key="">到 AI 按允許</button>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
