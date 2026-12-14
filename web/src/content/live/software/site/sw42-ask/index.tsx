// sw42-ask:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "求助描述"
export { css, js }

export default function Sw42Ask() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <h1>寫一則別人幫得上忙的求助</h1>
        {" "}
        <div className="grid">
          {" "}
          <form className="form">
            {" "}
            <label htmlFor="os">① 環境：作業系統與版本</label>
            {" "}
            <select id="os">
              {" "}
              <option value="">請選擇</option>
              {" "}
              <option value="macOS 15（Apple 晶片），Node.js v24.11.1">macOS 15（Apple 晶片）</option>
              {" "}
              <option value="Windows 11，Node.js v24.11.1">Windows 11</option>
              {" "}
            </select>
            {" "}
            <label htmlFor="cmd">② 執行的指令</label>
            {" "}
            <input id="cmd" type="text" placeholder="例如 npm install -g serve" />
            {" "}
            <label htmlFor="err">③ 完整的錯誤訊息（複製文字，不要截圖）</label>
            {" "}
            <textarea id="err" rows={3} placeholder="從指令那一行貼到最後一行" />
            {" "}
            <label htmlFor="tried">④ 已經試過什麼</label>
            {" "}
            <input id="tried" type="text" placeholder="例如 重開終端機" />
            {" "}
            <label htmlFor="goal">⑤ 我想做到什麼</label>
            {" "}
            <input id="goal" type="text" placeholder="例如 預覽自己的網站" />
            {" "}
          </form>
          {" "}
          <div className="side">
            {" "}
            <div className="preview">
              {" "}
              <div className="ph">預覽：要貼出去的求助</div>
              {" "}
              <div className="msg" id="msg">
                <span className="empty">填左邊的欄位，這裡會組成一則求助。</span>
              </div>
              {" "}
            </div>
            {" "}
            <ul className="checks">
              {" "}
              <li id="k-os">環境</li>
              {" "}
              <li id="k-cmd">指令</li>
              {" "}
              <li id="k-err">完整錯誤</li>
              {" "}
              <li id="k-tried">試過什麼</li>
              {" "}
              <li id="k-goal">目的</li>
              {" "}
            </ul>
            {" "}
            <div className="note">送出前檢查：密碼、金鑰、權杖（token）一律遮掉。</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
