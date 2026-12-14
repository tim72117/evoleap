// fs1-2k-modes:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 動手之前，先問誰"
export { css, js }

export default function Fs12kModes() {
  return (
    <>
      {" "}
      <div className="page" data-v="risk" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=risk">三種動作</button>
          <button type="button" data-set="v=modes">四種模式</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=risk">
          {" "}
          <div className="ttl">AI 會做的三種事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="read">
              <span className="tag g">讀</span>
              {" "}
              <b>讀檔</b>
              ：看一看，不改東西
            </div>
            {" "}
            <div className="card" data-k="edit">
              <span className="tag y">改</span>
              {" "}
              <b>改檔</b>
              ：會改到你的檔案
            </div>
            {" "}
            <div className="card" data-k="run">
              <span className="tag r">執行</span>
              {" "}
              <b>執行指令</b>
              ：可以安裝、上網、刪檔
            </div>
            {" "}
          </div>
          {" "}
          <div className="muted">越往下，出錯的代價越大</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=modes">
          {" "}
          <div className="ttl">哪些事要先問你？</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="hi=ask">每次都問</button>
            <button className="chip" data-set="hi=accept">自動接受修改</button>
            <button className="chip" data-set="hi=plan">先規劃</button>
            <button className="chip" data-set="hi=auto">自動</button>
          </div>
          {" "}
          <table>
            <tbody>
              <tr>
                <th>模式</th>
                <th>讀檔</th>
                <th>改檔</th>
                <th>執行指令</th>
              </tr>
              <tr data-k="ask all">
                <th>每次都問</th>
                <td>自動</td>
                <td>先問你</td>
                <td>先問你</td>
              </tr>
              <tr data-k="accept all">
                <th>自動接受修改</th>
                <td>自動</td>
                <td>自動</td>
                <td>先問你</td>
              </tr>
              <tr data-k="plan all">
                <th>先規劃</th>
                <td>自動</td>
                <td>不做，先寫計畫</td>
                <td>不做</td>
              </tr>
              <tr data-k="auto all">
                <th>自動</th>
                <td>自動</td>
                <td>自動</td>
                <td>大多自動，危險的仍會擋</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先問，是為了讓你看懂</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="look">看清楚指令和資料夾，再允許</div>
            {" "}
            <div className="card" data-k="no">看不懂就拒絕，請它解釋</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=read" />
          <button data-set="hi=edit" />
          <button data-set="hi=run" />
          <button data-set="v=modes" />
          <button data-set="hi=ask" />
          <button data-set="hi=accept" />
          <button data-set="hi=plan" />
          <button data-set="hi=auto" />
          <button data-set="hi=all" />
          <button data-set="v=end" />
          <button data-set="hi=look" />
          <button data-set="hi=no" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
