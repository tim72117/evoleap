// sw42-group2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw42-group2"
export { css, js }

export default function Sw42Group2() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h1>程式新手互助社群</h1>
        <div className="feed">
          <div className="m me">
            <b>小安</b>
            <p>{"環境：macOS 15，Node.js v24.11.1\n指令：npm install -g serve\n錯誤：EACCES: permission denied, mkdir '/usr/local/lib/node_modules/serve'（完整訊息附在下面）\n試過：重開終端機、重裝 Node.js"}</p>
          </div>
          <div className="m you">
            <b>熱心的阿哲</b>
            <p>這是全域安裝的權限問題，npm 官方文件有一篇專門講。我是改用 nvm 解決的 👍</p>
          </div>
        </div>
        <div className="btns">
          <button id="send">發問</button>
          <button id="more">看新回覆</button>
        </div>
      </div>
      {" "}
    </>
  )
}
