// fs24-4a-form:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙"
export { css, js }

export default function Fs244aForm() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-o="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="card">
            <b>🥐 草莓蛋糕 · NT$580</b>
            <br />
            <span className="muted">新鮮草莓、香草卡士達、戚風蛋糕</span>
          </div>
          {" "}
          <div className="chips mt" data-if="o=0">
            <button className="btn" id="fb-open" data-set="o=1">💬 意見回饋</button>
          </div>
          {" "}
          <div className="card mt" data-if="o=1">
            <b>哪裡可以更好？</b>
            <textarea id="fb-text" rows={2} />
            {" "}
            <input id="fb-mail" placeholder="Email（選填）" />
            {" "}
            <div className="muted auto">會一起送出：/cakes/strawberry · iPhone · Safari</div>
            {" "}
            <button className="btn mt" id="fb-send" data-set="o=2">送出</button>
          </div>
          {" "}
          <div className="card mt" data-if="o=2">
            <span className="tag g">已送出</span>
            {" 謝謝你！我們每週都會讀每一則回饋。"}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=p" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
