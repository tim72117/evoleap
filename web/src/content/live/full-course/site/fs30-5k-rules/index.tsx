// fs30-5k-rules:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "要不要寫進專案規則"
export { css, js }

export default function Fs305kRules() {
  return (
    <>
      {" "}
      <div className="page" data-v="again" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=again">又講一次</button>
          <button type="button" data-set="v=file">說明檔</button>
          <button type="button" data-set="v=sort">分一分</button>
          <button type="button" data-set="v=mem">記憶</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=again">
          {" "}
          <div className="ttl">又講了一次</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3">幫我看一下首頁標題為什麼跑版</div>
          {" "}
          <div className="msg" data-if="n=2|3">The heading overflows because of white-space: nowrap.</div>
          {" "}
          <div className="msg me" data-k="again" data-if="n=3">請用繁體中文回答，我昨天也說過了</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=file">
          {" "}
          <div className="ttl">專案說明檔 CLAUDE.md</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="f1">AI 每次開新對話，都先讀它</div>
            {" "}
            <div className="card" data-k="f2">就像新同事第一天上班，先讀「我們這裡的規矩」</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sort">
          {" "}
          <div className="ttl">這句要寫進規則嗎？</div>
          {" "}
          <table>
            <tbody>
              <tr data-k="c1">
                <th>回覆用繁體中文</th>
                <td data-if="n=1|2|3|4|5|6">
                  <span className="tag g">寫</span>
                  {" 糾正過兩次"}
                </td>
              </tr>
              <tr data-k="c2">
                <th>今天先修 header</th>
                <td data-if="n=2|3|4|5|6">
                  <span className="tag ">不寫</span>
                  {" 只有今天"}
                </td>
              </tr>
              <tr data-k="c3">
                <th>改完跑 npm test</th>
                <td data-if="n=3|4|5|6">
                  <span className="tag g">寫</span>
                  {" 每次都要"}
                </td>
              </tr>
              <tr data-k="c4">
                <th>React 是什麼</th>
                <td data-if="n=4|5|6">
                  <span className="tag ">不寫</span>
                  {" AI 本來就懂"}
                </td>
              </tr>
              <tr data-k="c5">
                <th>結帳頁不能自己改</th>
                <td data-if="n=5|6">
                  <span className="tag g">寫</span>
                  {" 改錯收不到錢"}
                </td>
              </tr>
              <tr data-k="c6">
                <th>專案有哪些檔案</th>
                <td data-if="n=6">
                  <span className="tag ">不寫</span>
                  {" 它自己看得到"}
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" data-k="yes" data-if="n=6">每次都適用、AI 猜不到、錯了代價大</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mem">
          {" "}
          <div className="ttl">放在哪裡？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="doc">
              <b>說明檔（CLAUDE.md）</b>
              <br />
              跟著專案走：這個專案的規矩
            </div>
            {" "}
            <div className="card" data-k="me">
              <b>記憶</b>
              <br />
              跟著你走：你個人的習慣，換專案也記得
            </div>
            {" "}
            <div className="card" data-k="ex">「我喜歡先看方案」放記憶；「結帳頁要先問」放說明檔</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">短短幾行就夠</div>
          {" "}
          <div className="code" data-k="md">{"# 專案規則\n- 回覆一律用繁體中文\n- 改完要跑 npm test，通過才回報完成\n- checkout.html（結帳）要先問我才能改"}</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=again" />
          <button data-set="v=file" />
          <button data-set="hi=f1" />
          <button data-set="hi=f2" />
          <button data-set="n=0" />
          <button data-set="v=sort" />
          <button data-set="hi=c1" />
          <button data-set="hi=c2" />
          <button data-set="hi=c3" />
          <button data-set="n=4" />
          <button data-set="hi=c4" />
          <button data-set="n=5" />
          <button data-set="hi=c5" />
          <button data-set="n=6" />
          <button data-set="hi=c6" />
          <button data-set="hi=yes" />
          <button data-set="v=mem" />
          <button data-set="hi=me" />
          <button data-set="hi=ex" />
          <button data-set="v=end" />
          <button data-set="hi=md" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
