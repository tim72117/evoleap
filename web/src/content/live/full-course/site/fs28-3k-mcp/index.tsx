// fs28-3k-mcp:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "MCP"
export { css, js }

export default function Fs283kMcp() {
  return (
    <>
      {" "}
      <div className="page" data-v="plug" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=plug">插座</button>
          <button type="button" data-set="v=can">能力</button>
          <button type="button" data-set="v=check">安裝前</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=plug">
          {" "}
          <div className="ttl">MCP = AI 的通用插座</div>
          <div className="sub">Model Context Protocol</div>
          <div className="col">
            <div className="card " data-k="p1">以前：每種工具都要特別寫一套接法</div>
            <div className="card " data-k="p2">現在：大家約好同一種接法，接上就能用</div>
            <div className="card " data-k="p3">
              <b>MCP 伺服器</b>
              ：把一個服務的功能，變成 AI 能呼叫的工具
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=can">
          {" "}
          <div className="ttl">接上去能做什麼</div>
          <div className="col">
            <div className="card " data-k="g" data-if="n=1|2|3|4">
              <b>GitHub</b>
              {" "}
              <span className="muted url">list_issues · create_issue · merge…</span>
              <div className="muted">讀寫看你給的權杖</div>
            </div>
            <div className="card " data-k="d" data-if="n=2|3|4">
              <b>資料庫</b>
              {" "}
              <span className="muted url">query · list_tables</span>
              <div className="muted">建議唯讀帳號，改不到資料</div>
            </div>
            <div className="card " data-k="b" data-if="n=3|4">
              <b>瀏覽器</b>
              {" "}
              <span className="muted url">open · click · screenshot</span>
              <div className="muted">會用你登入的狀態做事</div>
            </div>
            <div className="card " data-k="f" data-if="n=4">
              <b>設計稿</b>
              {" "}
              <span className="muted url">get_frame · get_styles</span>
              <div className="muted">讀得到設計師的畫面和顏色</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=check">
          {" "}
          <div className="ttl">安裝前看三件事</div>
          <div className="col">
            <div className="card " data-k="k1">① 誰做的？官方或可信任的來源</div>
            <div className="card " data-k="k2">② 有哪些工具？能讀、能寫，還是能刪</div>
            <div className="card " data-k="k3">③ 給它的權杖或帳號，權限是不是最小</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">幫 AI 接上插座</div>
          <div className="col">
            <div className="card " data-k="e1">MCP：AI 的通用插座</div>
            <div className="card " data-k="e2">接上就多了工具：讀 Issue、查資料、開網頁</div>
            <div className="card " data-k="e3">安裝前：誰做的、有哪些工具、權限最小</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">想讓 AI 查「上週有幾個人註冊」，要給資料庫 MCP 什麼帳號？</div>
          <div className="col">
            <div className="card " data-k="o0">管理員帳號，比較方便</div>
            <div className="card " data-k="o1">只能讀的唯讀帳號</div>
            <div className="card " data-k="o2">可以讀寫的一般帳號</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=p1" />
          <button data-set="hi=p2" />
          <button data-set="hi=p3" />
          <button data-set="v=can" />
          <button data-set="n=1" />
          <button data-set="hi=g" />
          <button data-set="n=2" />
          <button data-set="hi=d" />
          <button data-set="n=3" />
          <button data-set="hi=b" />
          <button data-set="n=4" />
          <button data-set="hi=f" />
          <button data-set="v=check" />
          <button data-set="hi=k1" />
          <button data-set="hi=k2" />
          <button data-set="hi=k3" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
