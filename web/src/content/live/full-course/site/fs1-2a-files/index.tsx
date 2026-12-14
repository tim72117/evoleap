// fs1-2a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "家目錄"
export { css, js }

export default function Fs12aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="home" data-hi="none" data-p="no">
        {" "}
        <section data-if="v=home">
          {" "}
          <div className="sub">家目錄</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">📁 Desktop</div>
            <div className="card">📁 Documents</div>
            <div className="card">📁 Downloads</div>
            {" "}
            <div className="card" data-k="new" data-if="p=yes">📁 projects</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=yes" />
          <button data-set="hi=new" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
