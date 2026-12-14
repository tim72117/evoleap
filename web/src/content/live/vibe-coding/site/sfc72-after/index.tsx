// sfc72-after:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "profile"
export { css, js }

export default function Sfc72After() {
  return (
    <>
      {" "}
      <div className="win">
        <header>profile</header>
        <ul>
          {" "}
          <li className="dir">
            <span className="ico" />
            src
          </li>
          {" "}
          <li className="in dir">
            <span className="ico" />
            pages
          </li>
          {" "}
          <li className="in2">
            <span className="ico" />
            index.html
          </li>
          {" "}
          <li id="about" className="in2">
            <span className="ico" />
            about.html
          </li>
          {" "}
          <li className="in2">
            <span className="ico" />
            contact.html
          </li>
          {" "}
          <li className="in dir">
            <span className="ico" />
            scripts
          </li>
          {" "}
          <li className="in2">
            <span className="ico" />
            hello.js
          </li>
          {" "}
          <li className="in2 dir">
            <span className="ico" />
            utils
          </li>
          {" "}
          <li className="in dir">
            <span className="ico" />
            styles
          </li>
          {" "}
          <li className="in2">
            <span className="ico" />
            base.css
          </li>
          {" "}
          <li className="dir">
            <span className="ico" />
            tools
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            a11y-check.mjs
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            check-button.mjs
          </li>
          {" "}
          <li className="dir">
            <span className="ico" />
            locales
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            package.json
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            README.md
          </li>
          {" "}
        </ul>
      </div>
    </>
  )
}
