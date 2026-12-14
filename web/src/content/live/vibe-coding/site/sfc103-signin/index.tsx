// sfc103-signin:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙｜登入"
export { css, js }

export default function Sfc103Signin() {
  return (
    <>
      {" "}
      <header className="top" style={{ "--brand": "#b45309" } as React.CSSProperties}>
        <div className="logo">
          <i />
          小森烘焙
        </div>
        <span className="sp" />
        <span className="who" id="who">訪客</span>
      </header>
      {" "}
      <div className="wrap">
        {" "}
        <div className="box card" id="box">
          {" "}
          <h1>登入小森烘焙</h1>
          {" "}
          <p className="muted">登入後可以看訂單紀錄、累積點數。</p>
          {" "}
          <button className="gbtn" id="google">
            <span className="g">G</span>
            使用 Google 帳號登入
          </button>
          {" "}
          <div className="or">或</div>
          {" "}
          <button className="btn ghost" style={{ width: "100%", justifyContent: "center" }}>用 Email 登入</button>
          {" "}
        </div>
        {" "}
        <div className="box card hide" id="pick">
          {" "}
          <p className="muted">選擇帳號以繼續使用「小森烘焙」</p>
          {" "}
          <button className="acc" id="acc">
            <span className="av">安</span>
            <span>
              <b>小安</b>
              <br />
              <span className="muted">an@example.com</span>
            </span>
          </button>
          {" "}
          <p className="tiny muted">密碼與兩步驟驗證都在 Google 的頁面上完成，網站拿不到你的密碼。</p>
          {" "}
        </div>
        {" "}
        <div className="box card hide" id="in">
          {" "}
          <div className="okc">✓</div>
          {" "}
          <h1>嗨，小安</h1>
          {" "}
          <p className="muted">已用 Google 帳號登入（an@example.com）</p>
          {" "}
          <p className="mono tiny">後端已驗證 ID Token：簽名、aud、exp 都正確</p>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
