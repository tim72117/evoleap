// sw41ai-cases:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "三個常見例子"
export { css, js }

export default function Sw41aiCases() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <h1>三個常見例子</h1>
        {" "}
        <p className="muted">不用背指令，認得關鍵字，知道怎麼跟 AI 說。</p>
        {" "}
        <div className="list">
          {" "}
          <button className="card" id="e-path">
            <span className="name">
              <b>找不到指令</b>
              <small>PATH</small>
            </span>
            <span className="keys">
              <code>command not found</code>
            </span>
            <span className="text">「剛裝好卻說找不到，請查它裝在哪裡。要改設定檔前先問我。」</span>
          </button>
          {" "}
          <button className="card" id="e-perm">
            <span className="name">
              <b>權限不夠</b>
              <small>Permission</small>
            </span>
            <span className="keys">
              <code>EACCES</code>
              {" "}
              <code>permission denied</code>
            </span>
            <span className="text">「不要用 sudo。有沒有不需要管理員權限的做法？」</span>
          </button>
          {" "}
          <button className="card" id="e-net">
            <span className="name">
              <b>網路被擋</b>
              <small>Proxy</small>
            </span>
            <span className="keys">
              <code>ETIMEDOUT</code>
              {" "}
              <code>ECONNRESET</code>
            </span>
            <span className="text">「我在公司網路。先查原因，不要改網路設定，告訴我要向 IT 問什麼。」</span>
          </button>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
