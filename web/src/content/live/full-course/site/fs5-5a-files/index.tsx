// fs5-5a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "專案資料夾"
export { css, js }

export default function Fs55aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="home" data-hi="none" data-d="no">
        {" "}
        <section data-if="v=home">
          {" "}
          <div className="sub">projects / profile</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card mono">index.html　styles.css　script.js</div>
            {" "}
            <div className="card mono" data-if="d=yes">a11y-check.mjs</div>
            {" "}
            <div className="card mono" data-k="loc" data-if="d=yes">
              locales/
              <br />
              {"　zh-TW.json"}
              <br />
              {"　en.json"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="d=yes" />
          <button data-set="hi=loc" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
