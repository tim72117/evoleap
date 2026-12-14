// lp42-shop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙｜結帳"
export { css, js }

export default function Lp42Shop() {
  return (
    <>
      {" "}
      <div className="testbar">測試模式：不會真的扣款，只能用測試卡號</div>
      {" "}
      <header className="top" style={{ "--brand": "#b45309" } as React.CSSProperties}>
        <div className="logo">
          <i />
          小森烘焙
        </div>
        <span className="sp" />
        <span className="who">結帳</span>
      </header>
      {" "}
      <div className="wrap">
        {" "}
        <div className="card sum">
          <h2>訂單</h2>
          <div className="li">
            <span>可頌 × 1</span>
            <span>NT$ 65</span>
          </div>
          <div className="li tot">
            <span>合計</span>
            <span>NT$ 65</span>
          </div>
        </div>
        {" "}
        <div className="card pay" id="payBox">
          {" "}
          <h2>信用卡付款</h2>
          {" "}
          <label htmlFor="card">卡號</label>
          <input id="card" type="text" placeholder="1234 1234 1234 1234" />
          {" "}
          <div className="row">
            <div style={{ flex: "1" }}>
              <label htmlFor="exp">到期日</label>
              <input id="exp" type="text" placeholder="MM / YY" />
            </div>
            <div style={{ flex: "1" }}>
              <label htmlFor="cvc">安全碼</label>
              <input id="cvc" type="text" placeholder="CVC" />
            </div>
          </div>
          {" "}
          <p className="msg" id="msg" />
          {" "}
          <button className="btn" id="pay">付款 NT$ 65</button>
          {" "}
        </div>
        {" "}
        <div className="card done hide" id="done">
          <div className="okc">✓</div>
          <h2>付款成功（測試）</h2>
          <p className="muted">訂單 #1042 已付款，狀態：paid</p>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
