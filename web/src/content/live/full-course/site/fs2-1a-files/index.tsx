// fs2-1a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Finder"
export { css, js }

export default function Fs21aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="f" data-hi="none" data-at="home" data-mv="0">
        {" "}
        <section data-if="v=f">
          {" "}
          <div className="sub" data-if="at=home">Finder · you</div>
          <div className="sub" data-if="at=docs">Finder · you / Documents</div>
          <div className="sub" data-if="at=proj">Finder · you / projects</div>
          {" "}
          <div data-if="at=home">
            <div className="f">📁 Desktop</div>
            <div className="f">📁 Documents</div>
            <div className="f">📁 projects</div>
          </div>
          {" "}
          <div data-if="at=docs">
            <div className="f" data-if="mv=0" data-k="shop">
              📁 shop-old
              <div className="muted">index.html、package.json</div>
            </div>
            <div className="f">📄 報告.docx</div>
          </div>
          {" "}
          <div data-if="at=proj">
            <div className="f">
              📁 hello
              <div className="muted">hello.html</div>
            </div>
            <div className="f">📁 bakery</div>
            <div className="f" data-if="mv=1" data-k="shop">
              {"📁 shop-old "}
              <span className="tag g">搬來了</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="at=docs" />
          <button data-set="hi=shop" />
          <button data-set="mv=1" />
          <button data-set="at=proj" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
