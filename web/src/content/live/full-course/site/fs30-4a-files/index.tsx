// fs30-4a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "bakery 資料夾"
export { css, js }

export default function Fs304aFiles() {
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
            <div className="card">index.html　checkout.html</div>
            <div className="card">products.css　styles.css</div>
            <div className="card" data-k="prog" data-if="p=yes">PROGRESS.md</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=yes" />
          <button data-set="hi=prog" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
