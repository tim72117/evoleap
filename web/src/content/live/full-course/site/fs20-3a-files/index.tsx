// fs20-3a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "專案檔案"
export { css, js }

export default function Fs203aFiles() {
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
            <div className="card s" data-k="b">📁 .claude / skills / release</div>
            <div className="card s ok" data-k="f" data-if="c=1">
              {"📄 SKILL.md　"}
              <span className="tag g">新增</span>
              <br />
              <span className="muted">使用者說「發版」時使用</span>
            </div>
            <div className="card s" data-k="d">📄 CHANGELOG.md</div>
            <div className="card s" data-k="e">📄 package.json</div>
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
