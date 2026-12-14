// fs1-1a-compare:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "我該用哪一種 AI 程式助手"
export { css, js }

export default function Fs11aCompare() {
  return (
    <>
      {" "}
      <div className="page" data-v="table" data-hi="none" data-rec="no" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=table">比較表</button>
          <button type="button" data-set="v=note">我的決定</button>
        </nav>
        {" "}
        <section data-if="v=table">
          {" "}
          <div className="muted mono">tool-choice.md · AI 整理的比較</div>
          {" "}
          <div className="ttl">我該用哪一種 AI 程式助手？</div>
          {" "}
          <div className="sub">零基礎、想做小店訂購網站、有 Claude Pro 帳號、用 Mac</div>
          {" "}
          <table>
            <tbody>
              <tr>
                <th />
                <th>聊天視窗</th>
                <th>編輯器助手</th>
                <th data-k="pro">
                  終端機代理
                  <div className="muted">例如 Claude Code</div>
                </th>
              </tr>
              <tr data-k="read">
                <td>讀專案檔案</td>
                <td>✗ 要自己貼</td>
                <td>△ 開著的檔案</td>
                <td>✓ 整個資料夾</td>
              </tr>
              <tr data-k="write">
                <td>改檔、建檔</td>
                <td>✗</td>
                <td>✓ 一次一處</td>
                <td>✓ 多個檔案</td>
              </tr>
              <tr data-k="run">
                <td>執行指令、跑測試</td>
                <td>✗</td>
                <td>△ 部分</td>
                <td>✓ 會先問你</td>
              </tr>
              <tr data-k="acct">
                <td>你的帳號能用嗎</td>
                <td>✓</td>
                <td>要另外訂閱</td>
                <td data-k="pro">✓ Pro 就能用</td>
              </tr>
              <tr>
                <td>適合這門課</td>
                <td>問概念</td>
                <td>之後再說</td>
                <td>⭐ 主力</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" data-k="rec" data-if="rec=yes">
            <b>建議</b>
            ：主力用終端機代理，聊天視窗留著問概念。
          </div>
          {" "}
          <div className="chips" data-if="rec=no">
            <button className="chip" data-set="rec=yes">看建議</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=note">
          {" "}
          <div className="ttl">我的決定</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-if="n=1|2|3">主力：Claude Code（終端機代理）</div>
            {" "}
            <div className="card" data-if="n=2|3">理由：看得到整個專案、會自己跑指令</div>
            {" "}
            <div className="card" data-if="n=3">問概念：用聊天視窗就好</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=table" />
          <button data-set="hi=read" />
          <button data-set="hi=write" />
          <button data-set="hi=run" />
          <button data-set="hi=acct" />
          <button data-set="rec=yes" />
          <button data-set="hi=rec" />
          <button data-set="v=note" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
