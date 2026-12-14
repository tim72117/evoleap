// sw41ai-msg:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "貼給 AI 的訊息"
export { css, js }

export default function Sw41aiMsg() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <h1>出錯時，貼給 AI 的訊息</h1>
        {" "}
        <p className="muted">四塊湊齊再送出。密碼、金鑰、權杖不要貼。</p>
        {" "}
        <div className="list">
          {" "}
          <button className="card" id="p-err">
            <span className="name">
              <b>錯誤訊息</b>
              <small>整段複製貼上</small>
            </span>
            <span className="text">
              <code>
                npm error code EACCES
                <br />
                npm error Error: EACCES: permission denied, mkdir '/usr/local/lib/node_modules/serve'
              </code>
            </span>
          </button>
          {" "}
          <button className="card" id="p-did">
            <span className="name">
              <b>我做了什麼</b>
              <small>照哪份教學、做到哪一步</small>
            </span>
            <span className="text">我照教學要裝 serve 這個工具，做到安裝那一步。</span>
          </button>
          {" "}
          <button className="card" id="p-want">
            <span className="name">
              <b>我想要什麼</b>
              <small>最後要達成的事</small>
            </span>
            <span className="text">我想在自己的電腦預覽做好的網站。</span>
          </button>
          {" "}
          <button className="card" id="p-stop">
            <span className="name">
              <b>先別改</b>
              <small>請它先查原因</small>
            </span>
            <span className="text">請先查原因，什麼都先不要安裝、刪除或修改。</span>
          </button>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
