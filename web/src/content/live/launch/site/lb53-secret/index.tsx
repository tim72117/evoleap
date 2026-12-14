// lb53-secret:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "機密 · 雲端主控台"
export { css, js }

export default function Lb53Secret() {
  return (
    <>
      {" "}
      <div className="top">☁ 雲端主控台　/　機密</div>
      <div className="body">
        <h2>新增機密</h2>
        <p>值只貼在這裡，不貼進對話。</p>
        <form id="f">
          <label>名稱</label>
          <input id="name" placeholder="例如 PAYMENT_KEY" />
          <label>值</label>
          <input id="val" type="password" />
          <button id="save" type="submit">建立</button>
        </form>
        <div id="done">已建立機密 PAYMENT_KEY（版本 1）</div>
      </div>
      {" "}
    </>
  )
}
