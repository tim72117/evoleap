// fc12-2-mail2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "信箱"
export { css }

export default function Fc122Mail2() {
  return (
    <>
      <div className="app">
        {" "}
        <div className="bar">
          <b>‹ 收件匣</b>
          <span>（第 2 版）</span>
        </div>
        {" "}
        <div className="subj" id="subj">重設你在 shop.example 的密碼</div>
        {" "}
        <div className="from">
          <div className="av">S</div>
          <div id="from">
            {"shop.example <noreply@shop.example>"}
            <br />
            寄給 我
          </div>
        </div>
        {" "}
        <div className="body mail" id="body">
          {" "}
          <p>你好，</p>
          {" "}
          <p>我們收到重設密碼的要求。如果是你本人，請按下面的按鈕：</p>
          {" "}
          <button className="cta" id="cta">設定新密碼</button>
          {" "}
          <p className="note" id="note">
            {"這個連結 "}
            <b>30 分鐘內</b>
            有效，而且只能使用一次。如果不是你申請的，不用理會這封信，你的密碼不會改變。
          </p>
          {" "}
          <p className="raw" id="raw">
            按鈕不能按的話，複製這個網址：
            <br />
            http://localhost:3000/reset?token=k7Q2x9mLw4Pz
          </p>
          {" "}
        </div>
        {" "}
        <div className="foot">shop.example · 這是系統自動寄出的信</div>
        {" "}
      </div>
    </>
  )
}
