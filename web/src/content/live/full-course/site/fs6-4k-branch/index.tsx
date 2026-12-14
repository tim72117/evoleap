// fs6-4k-branch:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分支、Pull Request 與版本標籤"
export { css, js }

export default function Fs64kBranch() {
  return (
    <>
      {" "}
      <div className="page" data-v="graph" data-hi="none" data-s="0" data-h="main" data-m="talk">
        {" "}
        <nav>
          <button type="button" data-set="v=graph">分支圖</button>
          <button type="button" data-set="v=pr">Pull Request</button>
          <button type="button" data-set="v=tags">標籤</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=graph">
          {" "}
          <div className="sub" data-k="head">
            HEAD 在：
            <b>
              <span data-if="h=main">main</span>
              <span data-if="h=feat">feature/contact</span>
            </b>
          </div>
          {" "}
          <table>
            <tbody>
              <tr>
                <th>main（主線）</th>
                <th data-if="s=1|2|3|4|5|6|7">feature/contact</th>
              </tr>
              <tr data-if="s=6|7" data-k="merge">
                <td>
                  <b style={{ color: "#7b4fc9" }}>● 合併聯絡表單</b>
                  <span className="tag" data-k="tag" data-if="s=7">v0.1.0</span>
                </td>
                <td />
              </tr>
              <tr data-if="s=3|4|5|6|7" data-k="fix">
                <td>● 修正首頁錯字</td>
                <td />
              </tr>
              <tr data-if="s=2|3|4|5|6|7" data-k="style">
                <td />
                <td>● 表單樣式</td>
              </tr>
              <tr data-if="s=2|3|4|5|6|7" data-k="form">
                <td />
                <td>● 新增聯絡表單</td>
              </tr>
              <tr>
                <td>● 手機版修好</td>
                <td data-if="s=1|2|3|4|5|6|7">↗ 從這裡分出去</td>
              </tr>
              <tr>
                <td>● 加上作品集</td>
                <td data-if="s=1|2|3|4|5|6|7" />
              </tr>
              <tr>
                <td>● 建立介紹頁</td>
                <td data-if="s=1|2|3|4|5|6|7" />
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-if="s=4|5">Pull Request：加上聯絡表單</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pr">
          {" "}
          <div className="sub">lin / profile　Pull Request #1</div>
          {" "}
          <div className="ttl">加上聯絡表單</div>
          {" "}
          <div className="muted">feature/contact → main，2 個 commit</div>
          {" "}
          <div className="card" data-k="desc" style={{ margin: "6px 0" }}>
            <b>這次做了什麼</b>
            <br />
            新增 contact.html：姓名、Email、留言
            <br />
            測試方式：npm test、送出空白表單
          </div>
          {" "}
          <div className="card" data-k="checks">✓ build 通過　✓ 測試 12 / 12 通過</div>
          {" "}
          <div className="card" data-k="files" data-if="m=files|done" style={{ marginTop: "6px" }}>變更：contact.html +48、index.html +1、styles.css +22</div>
          {" "}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="m=files">看變更的檔案</button>
            <button className="chip" data-k="mergebtn" data-set="m=done">合併 Pull Request</button>
          </div>
          {" "}
          <div className="tag g" data-if="m=done">已合併到 main</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tags">
          {" "}
          <div className="ttl">標籤：替版本取名字</div>
          {" "}
          <div className="card" data-k="tag">
            <span className="tag">v0.1.0</span>
            {" "}
            <span className="mono">a3f9c21</span>
            <div>第一個可以給人看的版本：個人介紹頁＋聯絡表單</div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>版號：大改版 . 加功能 . 修錯誤</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">什麼時候用哪一個</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="branch">
              <b>分支</b>
              ：開始做一件新的事
            </div>
            {" "}
            <div className="card" data-k="pr">
              <b>Pull Request</b>
              ：要合併回主線之前
            </div>
            {" "}
            <div className="card" data-k="vtag">
              <b>標籤</b>
              ：要發布一個版本的時候
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=head" />
          <button data-set="s=1" />
          <button data-set="h=feat" />
          <button data-set="s=2" />
          <button data-set="hi=form" />
          <button data-set="hi=style" />
          <button data-set="h=main" />
          <button data-set="s=3" />
          <button data-set="hi=fix" />
          <button data-set="s=4" />
          <button data-set="v=pr" />
          <button data-set="hi=desc" />
          <button data-set="hi=checks" />
          <button data-set="m=files" />
          <button data-set="hi=files" />
          <button data-set="m=done" />
          <button data-set="hi=mergebtn" />
          <button data-set="v=graph" />
          <button data-set="s=6" />
          <button data-set="hi=merge" />
          <button data-set="s=7" />
          <button data-set="hi=tag" />
          <button data-set="v=tags" />
          <button data-set="v=end" />
          <button data-set="hi=branch" />
          <button data-set="hi=pr" />
          <button data-set="hi=vtag" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
