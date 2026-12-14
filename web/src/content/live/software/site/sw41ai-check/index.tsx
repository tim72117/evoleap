// sw41ai-check:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同意之前先停一下"
export { css, js }

export default function Sw41aiCheck() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <h1>同意之前，先停一下</h1>
        {" "}
        <p className="muted">碰到這四種，先問清楚，看懂了才按同意。</p>
        {" "}
        <div className="grid">
          {" "}
          <button className="card" id="c-sys">
            <b>改系統設定</b>
            <small>PATH、設定檔、執行原則</small>
            <span className="text">問它：改哪個檔案的哪一行？怎麼改回原樣？</span>
          </button>
          {" "}
          <button className="card" id="c-admin">
            <b>要管理員權限</b>
            <small>sudo、系統管理員、輸入電腦密碼</small>
            <span className="text">問它：為什麼需要？有沒有只改自己帳號的做法？</span>
          </button>
          {" "}
          <button className="card" id="c-rm">
            <b>安裝或刪除東西</b>
            <small>install、uninstall、rm</small>
            <span className="text">問它：裝什麼、刪什麼、刪了找得回來嗎？</span>
          </button>
          {" "}
          <button className="card" id="c-net">
            <b>動到網路設定</b>
            <small>公司的 Proxy、憑證檢查</small>
            <span className="text">先問公司 IT。不讓它關掉憑證檢查。</span>
          </button>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
