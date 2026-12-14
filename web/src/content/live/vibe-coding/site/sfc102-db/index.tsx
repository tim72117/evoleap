// sfc102-db:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "本機測試資料庫"
export { css }

export default function Sfc102Db() {
  return (
    <>
      {" "}
      <header>本機測試資料庫</header>
      {" "}
      <main>
        {" "}
        <h2 id="users">
          users
          <span>會員帳號</span>
        </h2>
        {" "}
        <div className="tb">
          <table>
            <tbody>
              <tr>
                <th>id</th>
                <th>email</th>
                <th>password_hash</th>
              </tr>
              <tr>
                <td>1</td>
                <td>mei@example.com</td>
                <td>$2b$12$Qm7d…（60 字）</td>
              </tr>
            </tbody>
          </table>
        </div>
        {" "}
        <h2 id="sessions">
          sessions
          <span>號碼牌，user_id 指向 users.id</span>
        </h2>
        {" "}
        <div className="tb">
          <table>
            <tbody>
              <tr>
                <th>id</th>
                <th>user_id</th>
                <th>expires_at</th>
              </tr>
            </tbody>
          </table>
          <div className="empty">登出之後，這張表是空的</div>
        </div>
        {" "}
        <div className="stamp">沒有密碼原文，只有雜湊</div>
        {" "}
      </main>
    </>
  )
}
