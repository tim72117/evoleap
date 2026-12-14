// lp42-merchant:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "金流後台｜開通商家帳號"
export { css, js }

export default function Lp42Merchant() {
  return (
    <>
      {" "}
      <div style={{ "--brand": "#0f766e" } as React.CSSProperties}>
        {" "}
        <header className="top">
          <div className="logo">
            <i />
            金流後台
          </div>
          <span className="sp" />
          <span className="who">開通商家帳號</span>
        </header>
        {" "}
        <div className="wrap">
          {" "}
          <ol className="steps">
            <li className="on" id="k1">1 商店資料</li>
            <li id="k2">2 身分驗證</li>
            <li id="k3">3 收款帳戶</li>
            <li id="k4">4 送出審核</li>
          </ol>
          {" "}
          <div className="card f" id="f1">
            {" "}
            <h2>商店資料</h2>
            {" "}
            <label htmlFor="shop">商店名稱</label>
            <input id="shop" placeholder="例如 小森烘焙" />
            {" "}
            <label htmlFor="site">網站網址</label>
            <input id="site" placeholder="https://" />
            {" "}
            <label htmlFor="what">賣什麼</label>
            <select id="what">
              <option value="">請選擇</option>
              <option value="food">食品・烘焙</option>
              <option value="digital">數位內容</option>
            </select>
            {" "}
            <button className="btn" id="n1">下一步</button>
            {" "}
          </div>
          {" "}
          <div className="card f hide" id="f2">
            {" "}
            <h2>身分驗證</h2>
            {" "}
            <div className="lock">
              🔒 身分證字號、生日、證件照片：
              <b>這一頁請你自己填</b>
              。AI 不會看到、也不會代填。
            </div>
            {" "}
            <div className="ph" />
            <div className="ph" />
            <div className="ph short" />
            {" "}
            <button className="btn" id="n2">下一步</button>
            {" "}
          </div>
          {" "}
          <div className="card f hide" id="f3">
            {" "}
            <h2>收款帳戶</h2>
            {" "}
            <div className="lock">
              🔒 銀行代碼、帳號、戶名：
              <b>這一頁請你自己填</b>
              ，填好自己按下一步。
            </div>
            {" "}
            <div className="ph" />
            <div className="ph" />
            {" "}
            <button className="btn" id="n3">下一步</button>
            {" "}
          </div>
          {" "}
          <div className="card f hide" id="f4">
            {" "}
            <h2>確認並送出</h2>
            {" "}
            <p>
              送出後會進入審核，通常 1–3 個工作天。審核期間可以先用
              <b>測試模式</b>
              開發。
            </p>
            {" "}
            <button className="btn" id="n4">送出審核</button>
            {" "}
          </div>
          {" "}
          <div className="card f ok hide" id="f5">
            <h2>已送出，審核中</h2>
            <p>測試模式已經可以使用：到「開發者 · 金鑰」拿測試金鑰。</p>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
