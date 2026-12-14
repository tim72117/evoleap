// fs31-3a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "bakery 資料夾"
export { css, js }

export default function Fs313aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="dir" data-hi="none" data-p="no">
        {" "}
        <section data-if="v=dir">
          {" "}
          <div className="sub">bakery /</div>
          {" "}
          <div className="col">
            <div className="card">
              📁 .claude／CLAUDE.md
              <div data-k="sk" data-if="p=yes">{"　📁 skills／release／SKILL.md"}</div>
            </div>
            {" "}
            <div className="card">📁 src　CHANGELOG.md　package.json</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=yes" />
          <button data-set="hi=sk" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
