// swen-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Documents"
export { css, js }

export default function SwenFiles() {
  return (
    <>
      {" "}
      <div className="win">
        {" "}
        <header>
          <button id="back" type="button">‹ Documents</button>
          <b id="where">Documents</b>
        </header>
        {" "}
        <section id="docs">
          {" "}
          <ul>
            {" "}
            <li>
              <span className="ico file" />
              Work report.docx
            </li>
            {" "}
            <li>
              <span className="ico dir" />
              Trip photos
            </li>
            {" "}
            <li>
              <span className="ico file" />
              Household budget.xlsx
            </li>
            {" "}
            <li id="practice" className="hidden">
              <span className="ico dir" />
              practice
            </li>
            {" "}
          </ul>
          {" "}
          <button id="new" type="button">＋ New folder</button>
          {" "}
        </section>
        {" "}
        <section id="inside" className="hidden">
          {" "}
          <p className="empty">This folder is empty</p>
          {" "}
        </section>
        {" "}
      </div>
      {" "}
    </>
  )
}
