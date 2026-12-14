// sw63-fixed:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "作品 · 小安"
export { css }

export default function Sw63Fixed() {
  return (
    <>
      {" "}
      <div className="split">
        {" "}
        <div className="page">
          {" "}
          <div className="nav">
            <b>小安</b>
            <a href="#">首頁</a>
            <a href="#">關於我</a>
            <a href="#" className="on">作品</a>
          </div>
          {" "}
          <h1>我的作品</h1>
          {" "}
          <div className="cards">
            {" "}
            <div className="card" id="p1">
              <div className="cover">
                <svg viewBox="0 0 400 170" preserveAspectRatio="xMidYMid slice">
                  <rect width="400" height="170" fill="#fde68a" />
                  <circle cx="300" cy="60" r="38" fill="#fbbf24" />
                  <path d="M0 170 L120 70 L220 170 Z" fill="#d97706" />
                  <path d="M140 170 L260 90 L400 170 Z" fill="#b45309" />
                </svg>
              </div>
              <div className="t">山景攝影集</div>
              <div className="d">週末爬山拍的照片，整理成相簿。</div>
            </div>
            {" "}
            <div className="card" id="p2">
              <div className="cover">
                <svg viewBox="0 0 400 170" preserveAspectRatio="xMidYMid slice">
                  <rect width="400" height="170" fill="#bfdbfe" />
                  <rect x="60" y="40" width="120" height="90" rx="10" fill="#fff" />
                  <rect x="76" y="58" width="88" height="10" rx="5" fill="#93c5fd" />
                  <rect x="76" y="78" width="60" height="10" rx="5" fill="#cbd5e1" />
                  <rect x="220" y="40" width="120" height="90" rx="10" fill="#1d4ed8" />
                  <circle cx="280" cy="85" r="22" fill="#93c5fd" />
                </svg>
              </div>
              <div className="t">點心訂購頁</div>
              <div className="d">第一個用 AI 做出來的小網站。</div>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="dev" id="console">
          {" "}
          <div className="tabs">
            <span>Elements</span>
            <span className="on">Console</span>
            <span>Network</span>
          </div>
          {" "}
          <div className="msg log">
            {"作品載入完成：2 筆 "}
            <span className="src">projects.html:31</span>
          </div>
          {" "}
          <div className="clean" id="ok">✓ 沒有錯誤訊息</div>
          {" "}
          <div className="prompt">{">"}</div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
