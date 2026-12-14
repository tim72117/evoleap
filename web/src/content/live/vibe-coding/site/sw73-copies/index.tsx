// sw73-copies:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一件事放幾個地方"
export { css, js }

export default function Sw73Copies() {
  return (
    <>
      {" "}
      <div className="w" data-mode="copies" data-done="0">
        {" "}
        <div className="bar">
          <span className="t-copies">現在：電話寫在 4 個地方</span>
          <span className="t-single">改成：只寫在 site.config.js 一個地方</span>
        </div>
        {" "}
        <div className="area">
          {" "}
          <div className="src">
            <b>site.config.js</b>
            <code>
              {"phone: "}
              <em className="old">"02-2345-6789"</em>
              <em className="new">"04-2255-8080"</em>
            </code>
          </div>
          {" "}
          <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M50 30 L12 70" />
            <path d="M50 30 L37 70" />
            <path d="M50 30 L63 70" />
            <path d="M50 30 L88 70" />
          </svg>
          {" "}
          <div className="pages">
            {" "}
            <div className="pg p1">
              <b>首頁 index.html</b>
              <div className="ln" />
              <div className="ln s" />
              <div className="ph">
                {"電話 "}
                <span className="old">02-2345-6789</span>
                <span className="new">04-2255-8080</span>
              </div>
            </div>
            {" "}
            <div className="pg p2">
              <b>關於 about.html</b>
              <div className="ln" />
              <div className="ln s" />
              <div className="ph">
                {"電話 "}
                <span className="old">02-2345-6789</span>
                <span className="new">04-2255-8080</span>
              </div>
            </div>
            {" "}
            <div className="pg p3 miss">
              <b>聯絡頁上方 contact.html</b>
              <div className="ln" />
              <div className="ln s" />
              <div className="ph">
                {"電話 "}
                <span className="old">02-2345-6789</span>
                <span className="new">04-2255-8080</span>
              </div>
            </div>
            {" "}
            <div className="pg p4">
              <b>聯絡頁下方 contact.html</b>
              <div className="ln" />
              <div className="ln s" />
              <div className="ph">
                {"電話 "}
                <span className="old">02-2345-6789</span>
                <span className="new">04-2255-8080</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="btns">
          <button id="edit" type="button">把電話改成 04-2255-8080</button>
          <button id="single" type="button">改成單一來源</button>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
