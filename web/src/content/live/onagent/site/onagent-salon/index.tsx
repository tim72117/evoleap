// onagent-salon:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Acme 沙龍預約"
export { css, js }

export default function OnagentSalon() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <section className="card" id="calendar">
          {" "}
          <div className="head">
            <b>Acme 沙龍預約</b>
            <span className="legend">
              <span>
                <i style={{ background: "#2f8a53" }} />
                Amy
              </span>
              <span>
                <i style={{ background: "#3f7cc9" }} />
                Jordan
              </span>
              <span>
                <i style={{ background: "#c9578f" }} />
                Priya
              </span>
            </span>
          </div>
          {" "}
          <table>
            <thead id="days" />
            <tbody id="week" />
          </table>
          {" "}
        </section>
        {" "}
        <section className="card chat" id="chat">
          {" "}
          <header>
            客服
            <small>模擬，沒有連到真的 AI</small>
          </header>
          {" "}
          <div className="thread" id="thread" />
          {" "}
          <div className="chips">
            <button type="button" id="q-wed">Amy 星期三有空嗎？</button>
            <button type="button" id="q-tue">Amy 星期二有空嗎？</button>
            <button type="button" id="q-book">幫我訂</button>
            <button type="button" id="q-mine">我有哪些預約？</button>
            <button type="button" id="q-cancel">取消</button>
          </div>
          {" "}
          <button type="button" className="again" id="again">重新開始</button>
          {" "}
        </section>
        {" "}
      </div>
      {" "}
    </>
  )
}
