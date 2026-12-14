// sfc104-privacy:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "隱私權政策｜小森烘焙"
export { css }

export default function Sfc104Privacy() {
  return (
    <>
      {" "}
      <header>小森烘焙</header>
      {" "}
      <main>
        {" "}
        <h1>隱私權政策</h1>
        {" "}
        <p className="date">最後更新：2026 年 11 月 9 日</p>
        {" "}
        <h2 id="collect">1. 我們收集哪些資料</h2>
        {" "}
        <p className="new">用 Google 登入時：Email、名字、大頭貼、Google 帳號編號。</p>
        {" "}
        <p>下訂單時：取貨人姓名、電話、訂購內容。</p>
        {" "}
        <h2 id="use">2. 用來做什麼</h2>
        {" "}
        <p>確認訂單、通知取貨、讓你查訂單紀錄。</p>
        {" "}
        <h2 id="share">3. 和誰分享</h2>
        {" "}
        <p className="new">Google（登入驗證）：只用來確認你的身分。</p>
        {" "}
      </main>
    </>
  )
}
