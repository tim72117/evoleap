// sw63-broken:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "作品 · 小安"
export { css }

export default function Sw63Broken() {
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
              <div className="cover broken">
                <i>🖼</i>
                cover-1.jpg
              </div>
              <div className="t">山景攝影集</div>
              <div className="d">週末爬山拍的照片，整理成相簿。</div>
            </div>
            {" "}
            <div className="card" id="p2">
              <div className="cover broken">
                <i>🖼</i>
                cover-2.jpg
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
            <span className="on">
              Console
              <span className="cnt">2</span>
            </span>
            <span>Network</span>
          </div>
          {" "}
          <div className="msg log">
            {"作品載入完成：2 筆 "}
            <span className="src">projects.html:31</span>
          </div>
          {" "}
          <div className="msg err" id="e1">GET http://localhost:8000/cover-1.jpg 404 (Not Found)</div>
          {" "}
          <div className="msg err" id="e2">GET http://localhost:8000/cover-2.jpg 404 (Not Found)</div>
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
