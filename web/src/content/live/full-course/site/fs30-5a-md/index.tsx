// fs30-5a-md:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "CLAUDE.md"
export { css, js }

export default function Fs305aMd() {
  return (
    <>
      {" "}
      <div className="page" data-v="md" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=md">
          {" "}
          <div className="sub">bakery / CLAUDE.md</div>
          {" "}
          <div className="card mono">
            {" "}
            <div className="muted" data-if="n=0">（檔案還不存在）</div>
            {" "}
            <div data-if="n=1|2|3">
              # 專案規則
              <br />
              - 回覆一律用繁體中文
            </div>
            {" "}
            <div data-k="test">
              <span data-if="n=1|2">- 改完要測試</span>
              <span data-if="n=3">- 改完執行 `npm test`，全部通過才回報完成</span>
            </div>
            {" "}
            <div data-if="n=1|2|3">- checkout.html（結帳頁）要先問過才能改</div>
            {" "}
            <div data-k="extra" data-if="n=1">
              - 本專案使用 HTML、CSS 與 JavaScript
              <br />
              - 檔案：index.html、checkout.html…
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=extra" />
          <button data-set="n=2" />
          <button data-set="hi=test" />
          <button data-set="n=3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
