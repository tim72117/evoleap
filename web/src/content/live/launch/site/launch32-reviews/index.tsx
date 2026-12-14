// launch32-reviews:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "手工皂 · 留言"
export { css, js }

export default function Launch32Reviews() {
  return (
    <>
      {" "}
      <header>
        <b>小森選物</b>
        <span>手工皂（薰衣草）的留言</span>
      </header>
      {" "}
      <main>
        {" "}
        <div className="list" id="list">
          {" "}
          <div className="c">
            <b>小美</b>
            <p>香味很淡很舒服！</p>
          </div>
          {" "}
          <div className="c">
            <b>阿哲</b>
            <p>送人很適合。</p>
          </div>
          {" "}
        </div>
        {" "}
        <form id="f" className="f">
          <input id="name" placeholder="名字" />
          <textarea id="msg" placeholder="留言" />
          <button id="send" type="submit">送出留言</button>
        </form>
        {" "}
        <p className="safe" id="safe" />
        {" "}
      </main>
      {" "}
    </>
  )
}
