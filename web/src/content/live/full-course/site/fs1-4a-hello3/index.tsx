// fs1-4a-hello3:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "hello.html"
export { css, js }

export default function Fs14aHello3() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="pg blue">
            <div className="t" data-k="title">Hello！我是小安</div>
            <p>我是新手，正在學做網站。</p>
            <button id="contact" className="b big" data-k="btn">聯絡我</button>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=btn" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
