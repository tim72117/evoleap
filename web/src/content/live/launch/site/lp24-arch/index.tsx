// lp24-arch:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙的雲端架構"
export { css, js }

export default function Lp24Arch() {
  return (
    <>
      {" "}
      <div className="arch" id="arch" data-bw-stage="pack">
        {" "}
        <div className="secs">
          <button type="button" id="v-2" data-v="2">建置</button>
          <button type="button" id="v-3" data-v="3">運行</button>
        </div>
        {" "}
        <p id="say">設定做完了，接著建置、運行</p>
        {" "}
        <div className="stage">
          {" "}
          <div className="sec s1">
            <span>設定</span>
          </div>
          <div className="sec s2">
            <span>建置</span>
          </div>
          <div className="sec s3">
            <span>運行</span>
          </div>
          {" "}
          <svg className="wires" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path id="w-ask" className="ai" d="M10 21 L10 37" />
            <path id="w-y1" className="ai" d="M18 40 L46 19" />
            <path id="w-y2" className="ai" d="M18 38 L24 27 L76 27 L80 21" />
            <path id="w-y3" className="ai" d="M18 43 L30 43" />
            <path id="w-ci" className="run" d="M50 43 L62 43" />
            <path id="w-deploy" className="run" d="M74 49 L65 78" />
            <path id="w-p4" className="ai" d="M43 80 L24 60 L24 24 L18 18" />
            <path id="w-boot" className="run" d="M56 21 L56 78" />
            <path id="w-req" className="run" d="M19 81 L42 81" />
            <path id="w-db" className="run" d="M70 84 L92 84 L92 21" />
            <path id="w-res" className="run" d="M42 87 L19 87" />
            <path id="w-local" className="ai" d="M10 21 L10 37" />
            <path id="w-report" className="ai" d="M10 21 L10 37" />
          </svg>
          {" "}
          <button type="button" className="node" id="n-ai" data-k="ai" style={{ left: "10%", top: "15%", width: "17%", "--c": "#25211e" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="8" width="16" height="11" rx="3" />
              <path d="M12 8V4M9 13h.01M15 13h.01M9 16h6M2 13v2M22 13v2" />
            </svg>
            <b>AI</b>
          </button>
          {" "}
          <button type="button" className="node" id="n-you" data-k="you" style={{ left: "10%", top: "43%", width: "17%", "--c": "#d97706" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1-4.500 4.500-6 8-6s7 1.500 8 6" />
            </svg>
            <b>你</b>
          </button>
          {" "}
          <button type="button" className="node" id="n-visitor" data-k="visitor" style={{ left: "10%", top: "84%", width: "17%", "--c": "#5c5249" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
            </svg>
            <b>訪客</b>
          </button>
          {" "}
          <button type="button" className="node ok" id="n-secret" data-k="secret" style={{ left: "56%", top: "15%", width: "28%", "--c": "#8b46c2" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="10" width="16" height="11" rx="2.500" />
              <path d="M8 10V7a4 4 0 018 0v3M12 14v3" />
            </svg>
            <b>Secret Manager</b>
          </button>
          {" "}
          <button type="button" className="node ok" id="n-sql" data-k="sql" style={{ left: "85%", top: "15%", width: "22%", "--c": "#1e8e5a" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="5.500" rx="7.500" ry="2.800" />
              <path d="M4.500 5.500v13c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800v-13M4.500 12c0 1.500 3.400 2.800 7.500 2.800s7.500-1.300 7.500-2.800" />
            </svg>
            <b>Cloud SQL</b>
          </button>
          {" "}
          <button type="button" className="node" id="n-git" data-k="git" style={{ left: "40%", top: "43%", width: "20%", "--c": "#4b5563" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 4h13v14H7a2 2 0 00-2 2zM5 4v16M7 22h11v-4" />
            </svg>
            <b>GitHub</b>
          </button>
          {" "}
          <button type="button" className="node" id="n-ci" data-k="ci" style={{ left: "74%", top: "43%", width: "24%", "--c": "#c5780a" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12a8 8 0 0114-5.500L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.500L4 15M4 20v-5h5" />
            </svg>
            <b>CI/CD</b>
            <small>
              打包映像檔
              <br />
              不含金鑰
            </small>
          </button>
          {" "}
          <button type="button" className="node" id="n-run" data-k="run" style={{ left: "56%", top: "84%", width: "28%", "--c": "#1a73e8" } as React.CSSProperties}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z" />
              <path d="M10 9l5 3-5 3z" />
            </svg>
            <b>Cloud Run</b>
          </button>
          {" "}
          <span className="tag via" data-w="ask" data-gk="you" style={{ left: "10%", top: "25.5%" }}>請你做</span>
          <span className="tag via" data-w="ask" data-gk="ask" style={{ left: "10%", top: "25.5%" }}>問你</span>
          <span className="tag via" data-w="y1" style={{ left: "32%", top: "30%" }}>你放值</span>
          <span className="tag via" data-w="y2" style={{ left: "68%", top: "27%" }}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4" />
            </svg>
            MCP
          </span>
          <span className="tag via" data-w="y3" style={{ left: "23%", top: "51%" }}>git push</span>
          <span className="tag via" data-w="p4" data-sec="2" style={{ left: "27%", top: "55%" }}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4" />
            </svg>
            監看
          </span>
          <span className="tag via" data-w="p4" data-sec="3" style={{ left: "27%", top: "66%" }}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4" />
            </svg>
            查紀錄
          </span>
          <span className="tag lab" data-w="deploy" style={{ left: "70%", top: "63%" }}>部署</span>
          <span className="tag lab" data-w="boot" style={{ left: "56%", top: "69%" }}>啟動時讀密碼</span>
          <span className="tag lab" data-w="req" style={{ left: "30.5%", top: "77%" }}>請求</span>
          <span className="tag lab" data-w="db" style={{ left: "92%", top: "68%" }}>查寫</span>
          <span className="tag lab" data-w="res" style={{ left: "30.5%", top: "91.5%" }}>回應</span>
          <span className="tag via reply" data-w="local">本機回 200</span>
          <span className="tag via reply" data-w="report">部署成功・網址可開・無異常</span>
          <i id="dot" />
          <i className="at" id="ok-sql" data-bw-signal="ok-sql" data-ok="sql" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="ok-push" data-bw-signal="ok-push" data-ok="push" style={{ left: "40%", top: "43%" }} />
          <i className="at" id="done-push" data-ok="push" data-still="" style={{ left: "40%", top: "43%" }} />
          <i className="at" id="ok-pack" data-bw-signal="ok-pack" data-ok="pack" style={{ left: "40%", top: "43%" }} />
          <i className="at" id="done-pack" data-ok="pack" data-still="" style={{ left: "40%", top: "43%" }} />
          <i className="at" id="s-1" data-s="1" style={{ left: "56%", top: "15%" }} />
          <i className="at" id="s-2" data-s="2" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="s-3" data-s="3" style={{ left: "40%", top: "43%" }} />
          <i className="at" id="s-4" data-s="4" style={{ left: "74%", top: "43%" }} />
          <i className="at" id="s-5" data-s="5" style={{ left: "74%", top: "43%" }} />
          <i className="at" id="s-6" data-s="6" style={{ left: "56%", top: "84%" }} />
          <i className="at" id="s-7" data-s="7" style={{ left: "56%", top: "84%" }} />
          <i className="at" id="s-8" data-s="8" style={{ left: "10%", top: "43%" }} />
          <i className="at" id="s-9" data-s="9" style={{ left: "74%", top: "43%" }} />
          <i className="at" id="s-10" data-s="10" style={{ left: "56%", top: "15%" }} />
          <i className="at" id="s-11" data-s="11" style={{ left: "10%", top: "84%" }} />
          <i className="at" id="s-12" data-s="12" style={{ left: "85%", top: "15%" }} />
          <i className="at" id="s-13" data-s="13" style={{ left: "56%", top: "84%" }} />
          <i className="at" id="s-14" data-s="14" style={{ left: "10%", top: "15%" }} />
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
