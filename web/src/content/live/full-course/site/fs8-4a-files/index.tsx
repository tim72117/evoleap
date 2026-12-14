// fs8-4a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "bakery 資料夾"
export { css, js }

export default function Fs84aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="dir" data-hi="none" data-p="0">
        {" "}
        <section data-if="v=dir">
          {" "}
          <div className="sub">projects / bakery</div>
          <div className="col">
            <div className="card">server.js</div>
            <div className="card">public/app.js</div>
            <div className="card">package.json</div>
            <div className="card">.gitignore</div>
            <div className="card" data-k="env" data-if="p=1|2">.env</div>
            <div className="card" data-k="ex" data-if="p=2">.env.example</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=dir" />
          <button data-set="p=1" />
          <button data-set="p=2" />
          <button data-set="hi=ex" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
