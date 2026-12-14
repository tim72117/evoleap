// fs31-4a-set:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = ".claude/settings.json"
export { css, js }

export default function Fs314aSet() {
  return (
    <>
      {" "}
      <div className="page" data-v="s" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=s">
          {" "}
          <div className="sub">bakery / .claude / settings.json</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-if="n=0">
              <span className="muted">（還沒有設定任何檢查站）</span>
            </div>
            {" "}
            <div className="card" data-k="post" data-if="n=1">
              <span className="tag">PostToolUse</span>
              {" Edit、Write 之後"}
              <br />
              <span className="mono">sh scripts/check-file.sh</span>
            </div>
            {" "}
            <div className="card" data-k="stop" data-if="n=1">
              <span className="tag g">Stop</span>
              {" 要結束時"}
              <br />
              <span className="mono">npm test --silent</span>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=post" />
          <button data-set="hi=stop" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
