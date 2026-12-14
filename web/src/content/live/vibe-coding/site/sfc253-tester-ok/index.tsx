// sfc253-tester-ok:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "結構化資料測試工具"
export { css, js }

export default function Sfc253TesterOk() {
  return (
    <>
      {" "}
      <div className="app-top">
        <div className="logo" />
        結構化資料測試工具
        <span className="sp" />
      </div>
      {" "}
      <div className="wrap">
        {" "}
        <div className="bar">
          <input id="url" className="in mono" placeholder="貼上要測試的網址" />
          <button className="btn" id="run">測試網址</button>
        </div>
        {" "}
        <div id="idle" className="card muted">貼上網址後按「測試網址」。</div>
        {" "}
        <div id="res" className="gone">
          {" "}
          <div className="sum">
            <div className="card">
              {"偵測到 "}
              <span className="pill">產品</span>
              {" 1 項"}
            </div>
            <div className="card" id="errs">
              <span className="pill ok">沒有錯誤</span>
              {" "}
              <span className="pill ok">沒有警告</span>
            </div>
          </div>
          {" "}
          <div className="card">
            {" "}
            <div className="issue" id="ok1">
              <span className="pill ok">有效</span>
              <div>
                <b>產品：奶油可頌</b>
                <div className="muted">可以顯示評分、價格與庫存</div>
              </div>
            </div>
            {" "}
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
