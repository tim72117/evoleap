// fs33-1a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = ".claude 資料夾"
export { css, js }

export default function Fs331aFiles() {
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
            <div className="card">CLAUDE.md　index.html　package.json</div>
            {" "}
            <div className="card">
              📁 .claude
              <div data-k="set" data-if="p=yes">{"　settings.json：deny 與 ask"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=yes" />
          <button data-set="hi=set" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
