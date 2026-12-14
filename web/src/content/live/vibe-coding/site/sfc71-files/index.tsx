// sfc71-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "profile"
export { css, js }

export default function Sfc71Files() {
  return (
    <>
      {" "}
      <div className="win">
        <header>profile</header>
        <ul>
          {" "}
          <li className="dir">
            <span className="ico" />
            locales
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            en.json
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            zh-TW.json
          </li>
          {" "}
          <li id="copydir" className="dir">
            <span className="ico" />
            新增資料夾
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            a.html
          </li>
          {" "}
          <li className="in">
            <span className="ico" />
            index copy.html
          </li>
          {" "}
          <li id="a11y" className="">
            <span className="ico" />
            a11y-check.mjs
          </li>
          {" "}
          <li id="check" className="">
            <span className="ico" />
            check-button.mjs
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            contact.html
          </li>
          {" "}
          <li id="final2" className="">
            <span className="ico" />
            final2-改.html
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            index.html
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            main.js
          </li>
          {" "}
          <li id="old" className="">
            <span className="ico" />
            style-old.css
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            styles.css
          </li>
          {" "}
          <li className="">
            <span className="ico" />
            utils.js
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
