// fc12-2-mail1:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "信箱"
export { css }

export default function Fc122Mail1() {
  return (
    <>
      <div className="app">
        {" "}
        <div className="bar">
          <b>‹ 收件匣</b>
          <span>（第 1 版）</span>
        </div>
        {" "}
        <div className="subj" id="subj">Reset your password</div>
        {" "}
        <div className="from">
          <div className="av">?</div>
          <div id="from">
            noreply@mailsvc-8812.example
            <br />
            寄給 我
          </div>
        </div>
        {" "}
        <div className="body" id="body">
          {" "}
          <p>Hi,</p>
          {" "}
          <p>
            {"Someone requested a password reset. "}
            <button className="tiny" id="link">click here</button>
          </p>
          {" "}
          <p className="raw">http://localhost:3000/reset?token=k7Q2x9mLw4Pz</p>
          {" "}
        </div>
        {" "}
      </div>
    </>
  )
}
