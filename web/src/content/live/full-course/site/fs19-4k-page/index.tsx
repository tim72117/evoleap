// fs19-4k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "密碼的保險箱"
export { css, js }

export default function Fs194kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="code" data-hi="none" data-t="0" data-r="0">
        {" "}
        <nav>
          <button type="button" data-set="v=code">找找看</button>
          <button type="button" data-set="v=wrong">放錯地方</button>
          <button type="button" data-set="v=box">保險箱</button>
          <button type="button" data-set="v=who">誰能開</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=code">
          {" "}
          <div className="ttl">這段程式哪裡有問題？</div>
          <div className="code">{"db.js\nconst db = new pg.Pool({\n  host: process.env.DB_HOST,\n  user: 'bakery',"}</div>
          <div className="code" data-if="t=1" data-k="pw" style={{ marginTop: "4px" }}>{"  password: 'Xs8#bakery2026!',\n  database: 'bakery',\n})"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=wrong">
          {" "}
          <div className="ttl">機密常被放錯的地方</div>
          <div className="col t">
            <div className="card s" data-k="w1">寫在程式碼裡：push 就公開</div>
            <div className="card s" data-k="w2">git 歷史：刪掉後舊 commit 裡還在</div>
            <div className="card s" data-k="w3">Cloud Run 環境變數：進主控台的人都看得到</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=box">
          {" "}
          <div className="ttl">🔐 Secret Manager</div>
          <table>
            <tbody>
              <tr>
                <th>機密</th>
                <th>版本</th>
              </tr>
              <tr data-k="box">
                <td>db-password</td>
                <td>
                  v1、v2 已停用；
                  <b>v3 latest</b>
                </td>
              </tr>
              <tr>
                <td>payment-key</td>
                <td>v1 latest</td>
              </tr>
            </tbody>
          </table>
          <div className="card s" data-k="ver" data-if="r=1" style={{ marginTop: "8px" }}>換密碼＝存新版本，網站讀 latest，不用改程式</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=who">
          {" "}
          <div className="ttl">誰能打開</div>
          <div className="col t">
            <div className="card s ok" data-k="web">🤖 網站的服務帳號：只能讀 ✓</div>
            <div className="card s bad" data-k="dep">🤖 deployer：沒有權限</div>
            <div className="card s" data-k="oth">👀 其他人：沒有權限</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">機密放保險箱</div>
          <div className="col t">
            <div className="card " data-k="a">不放程式碼和 git</div>
            <div className="card " data-k="b">換密碼＝存新版本</div>
            <div className="card " data-k="c">push 過的密碼要換掉</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="t=1" />
          <button data-set="hi=pw" />
          <button data-set="hi=w1" />
          <button data-set="v=wrong" />
          <button data-set="hi=w2" />
          <button data-set="hi=box" />
          <button data-set="v=box" />
          <button data-set="r=1" />
          <button data-set="hi=ver" />
          <button data-set="v=who" />
          <button data-set="hi=web" />
          <button data-set="hi=c" />
          <button data-set="v=end" />
          <button data-set="v=code" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
