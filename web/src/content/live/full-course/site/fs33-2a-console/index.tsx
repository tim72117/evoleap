// fs33-2a-console:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端主控台"
export { css, js }

export default function Fs332aConsole() {
  return (
    <>
      {" "}
      <div className="page" data-v="u" data-hi="none" data-st="new">
        {" "}
        <section data-if="v=u">
          {" "}
          <div className="sub">
            {"雲端主控台・資料庫 bakery-db "}
            <span className="tag r">正式環境</span>
          </div>
          {" "}
          <div className="ttl">使用者與權限</div>
          {" "}
          <table data-k="list">
            <tbody>
              <tr>
                <th>使用者</th>
                <th>權限</th>
              </tr>
              <tr>
                <td>owner</td>
                <td>讀寫（擁有者）</td>
              </tr>
              <tr data-if="st=ok" data-k="row">
                <td>ai_reader</td>
                <td>唯讀</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card form" data-if="st=new">
            {" "}
            <label>
              {"使用者名稱 "}
              <input id="user" type="text" placeholder="例如 ai_reader" />
            </label>
            {" "}
            <label data-k="role">
              {"權限 "}
              <select id="role">
                <option value="">請選擇</option>
                <option value="ro">唯讀（只能查詢）</option>
                <option value="rw">讀寫</option>
              </select>
            </label>
            {" "}
            <label data-k="pw">
              {"密碼 "}
              <input id="pw" type="password" placeholder="至少 16 個字元" />
            </label>
            {" "}
            <button className="chip" id="create" data-set="st=ok">建立使用者</button>
          </div>
          {" "}
          <div className="card" data-k="ok" data-if="st=ok" style={{ marginTop: "8px" }}>✓ 已建立使用者（密碼不會再顯示）</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=u" />
          <button data-set="hi=list" />
          <button data-set="hi=role" />
          <button data-set="hi=pw" />
          <button data-set="hi=row" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
