// sw42-group:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw42-group"
export { css, js }

export default function Sw42Group() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h1>程式新手互助社群</h1>
        <div className="feed">
          <div className="m me">
            <b>小安</b>
            <p>npm 裝不起來，怎麼辦？？</p>
          </div>
          <div className="m you">
            <b>熱心的阿哲</b>
            <p>你是 Mac 還是 Windows？打了什麼指令？</p>
          </div>
          <div className="m you">
            <b>Mia</b>
            <p>錯誤訊息整段貼上來看看，截圖太糊了 😅</p>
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
