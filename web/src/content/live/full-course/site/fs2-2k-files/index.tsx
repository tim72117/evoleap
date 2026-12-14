// fs2-2k-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Finder"
export { css, js }

export default function Fs22kFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="f" data-hi="none" data-at="you" data-n="0">
        {" "}
        <section data-if="v=f">
          {" "}
          <div className="sub" data-if="at=you">Finder · you</div>
          <div className="sub" data-if="at=projects">Finder · you / projects</div>
          <div className="sub" data-if="at=notes">Finder · you / projects / notes</div>
          {" "}
          <div data-if="at=you" data-k="win">
            <div className="f">📁 Desktop</div>
            <div className="f">📁 Documents</div>
            <div className="f">📁 Downloads</div>
            <div className="f">📁 projects</div>
          </div>
          {" "}
          <div data-if="at=projects" data-k="win">
            <div className="f">📁 hello</div>
            <div className="f" data-if="n=1" data-k="new">
              {"📁 notes "}
              <span className="tag g">新的</span>
            </div>
          </div>
          {" "}
          <div data-if="at=notes" data-k="win">
            <div className="f muted">（空的資料夾）</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=win" />
          <button data-set="at=projects" />
          <button data-set="n=1" />
          <button data-set="hi=new" />
          <button data-set="at=notes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
