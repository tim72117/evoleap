// lp42-dash:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "金流後台"
export { css, js }

export default function Lp42Dash() {
  return (
    <>
      {" "}
      <div className="pg" id="pg" style={{ "--brand": "#0f766e" } as React.CSSProperties}>
        {" "}
        <header className="top">
          <div className="logo">
            <i />
            金流後台
          </div>
          <span className="sp" />
          <button className="mode" id="mode">
            <span className="sw">
              <i />
            </span>
            <span id="mlabel">測試模式</span>
          </button>
          <span className="who">小森烘焙 ▾</span>
        </header>
        {" "}
        <div className="banner" id="banner">你正在看測試資料。這裡的付款都不是真的錢。</div>
        {" "}
        <div className="app">
          {" "}
          <nav className="side">
            <a>總覽</a>
            <a className="on">開發者 · 金鑰</a>
            <a>付款紀錄</a>
            <a>Webhook</a>
          </nav>
          {" "}
          <main className="main">
            {" "}
            <h1>API 金鑰</h1>
            {" "}
            <div className="card keys">
              {" "}
              <div className="kv">
                <span>公開金鑰（放在網頁）</span>
                <b className="mono" id="pk">pk_test_51Nx…a8Qd</b>
              </div>
              {" "}
              <div className="kv">
                <span>密鑰（只放伺服器）</span>
                <b className="mono" id="sk">sk_test_••••••••••••••••7Rk2</b>
              </div>
              {" "}
            </div>
            {" "}
            <h2 style={{ marginTop: "18px" }}>最近的付款</h2>
            {" "}
            <div className="card">
              <table>
                <tbody>
                  <tr>
                    <th>時間</th>
                    <th>金額</th>
                    <th>狀態</th>
                    <th>卡號</th>
                  </tr>
                  <tr>
                    <td>11/09 14:02</td>
                    <td>NT$ 65</td>
                    <td>
                      <span className="tag ok">成功</span>
                    </td>
                    <td className="mono">•••• 4242</td>
                  </tr>
                  <tr>
                    <td>11/09 14:01</td>
                    <td>NT$ 65</td>
                    <td>
                      <span className="tag bad">被拒絕</span>
                    </td>
                    <td className="mono">•••• 0002</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {" "}
            <div className="note live hide" id="live">正式模式：這裡的付款都是真的錢。正式金鑰要等商家審核通過才會出現。</div>
            {" "}
          </main>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
