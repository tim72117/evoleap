// sfc253-tester:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "結構化資料測試工具"
export { css, js }

export default function Sfc253Tester() {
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
              <span className="pill bad">1 個錯誤</span>
              {" "}
              <span className="pill warn">1 個警告</span>
            </div>
          </div>
          {" "}
          <div className="card">
            {" "}
            <div className="issue" id="err1">
              <span className="pill bad">錯誤</span>
              <div>
                <b>缺少欄位「image」</b>
                <div className="muted">產品必須有圖片網址才會顯示複合式結果</div>
              </div>
            </div>
            {" "}
            <div className="issue" id="warn1">
              <span className="pill warn">警告</span>
              <div>
                <b>「price」的格式不正確：「NT$65」</b>
                <div className="muted">價格請只填數字，幣別另外寫在 priceCurrency</div>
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
