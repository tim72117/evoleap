// fs31-1a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "bakery 資料夾"
export { css, js }

export default function Fs311aFiles() {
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
            <div className="card">📁 src　　package.json</div>
            <div className="card">.env.example　README.md</div>
            {" "}
            <div className="card" data-k="sc" data-if="p=yes">📁 scripts／predeploy.sh</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=yes" />
          <button data-set="hi=sc" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
