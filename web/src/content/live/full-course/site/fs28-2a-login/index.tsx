// fs28-2a-login:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "登入"
export { css, js }

export default function Fs282aLogin() {
  return (
    <>
      {" "}
      <div className="page" data-v="login" data-hi="none" data-st="0">
        {" "}
        <nav>
          <button type="button" data-set="v=login">登入頁</button>
          <button type="button" data-set="v=list">清單</button>
        </nav>
        {" "}
        <section data-if="v=login">
          {" "}
          <div className="ttl">gcloud 登入</div>
          <div data-if="st=0">
            <div className="col">
              <div className="card " data-k="a">選擇帳號：you@example.com</div>
              <div className="card " data-k="p">密碼只在這個登入頁由你自己輸入</div>
              <div className="card " data-k="ok">
                <button className="btn o" data-set="st=1">允許</button>
              </div>
            </div>
          </div>
          <div className="card good" data-k="done" data-if="st=1">✓ 登入完成，回到終端機</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="sub url">docs/cli-checklist.md</div>
          <table>
            <tbody>
              <tr>
                <th>事情</th>
                <th>能用 CLI？</th>
                <th>指令</th>
              </tr>
              <tr data-k="yes">
                <td>部署、記憶體、環境變數</td>
                <td>✓</td>
                <td>gcloud run</td>
              </tr>
              <tr>
                <td>看錯誤記錄</td>
                <td>✓</td>
                <td>gcloud logging read</td>
              </tr>
              <tr>
                <td>DNS 紀錄</td>
                <td>✓</td>
                <td>wrangler</td>
              </tr>
              <tr>
                <td>Issue、PR、密鑰</td>
                <td>✓</td>
                <td>gh</td>
              </tr>
              <tr data-k="no">
                <td>帳單與付款方式</td>
                <td>✗</td>
                <td>只能網頁，你來</td>
              </tr>
              <tr data-k="no">
                <td>第一次登入、兩步驟驗證</td>
                <td>✗</td>
                <td>只能你本人</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=login" />
          <button data-set="hi=ok" />
          <button data-set="st=1" />
          <button data-set="hi=done" />
          <button data-set="v=list" />
          <button data-set="hi=no" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
