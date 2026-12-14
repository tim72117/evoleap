// fb-app:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "開發者網站：建立 App"
export { css }

export default function FbApp() {
  return (
    <>
      {" "}
      <header className="top">
        <b>開發者網站</b>
        <span>我的 App</span>
      </header>
      {" "}
      <main>
        {" "}
        <h1>建立 App</h1>
        {" "}
        <p className="hint">App 是你的程式在 Facebook 的身分。之後程式發文，都是用這個 App 的名義申請權限。</p>
        {" "}
        <label>
          App 名稱
          <input id="name" type="text" placeholder="例如：網站發文小幫手" />
        </label>
        {" "}
        <label>
          {"用途\n      "}
          <select id="use">
            {" "}
            <option value="">請選擇</option>
            {" "}
            <option value="pages">管理粉絲專頁</option>
            {" "}
            <option value="login">讓使用者用 Facebook 登入</option>
            {" "}
          </select>
          {" "}
        </label>
        {" "}
        <button id="create">建立 App</button>
        {" "}
      </main>
      {" "}
    </>
  )
}
