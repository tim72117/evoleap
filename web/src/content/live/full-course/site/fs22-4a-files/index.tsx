// fs22-4a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "專案檔案"
export { css, js }

export default function Fs224aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="tree" data-hi="none" data-c="0">
        {" "}
        <section data-if="v=tree">
          {" "}
          <div className="ttl">shop 專案</div>
          <div className="col t">
            <div className="card s" data-k="a">📁 src</div>
            <div className="card s" data-k="b">📁 scripts ／ privacy.ts</div>
            <div className="card s" data-k="c">📁 exports</div>
            <div className="muted" data-if="c=0">exports 目前是空的</div>
            <div className="card s ok" data-k="f" data-if="c=1">
              {"📄 test-amy.json　"}
              <span className="tag g">新增</span>
              <br />
              <span className="muted">會員 1・訂單 2・留言 1・電子報 1・錯誤回報 3</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="c=1" />
          <button data-set="hi=f" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
