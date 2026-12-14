// lp44-registrar:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網域管理 · shop.example"
export { css, js }

export default function Lp44Registrar() {
  return (
    <>
      {" "}
      <div className="top">
        <span className="logo">◆ 網域商</span>
        <span>我的網域</span>
        <span className="cur">DNS 設定</span>
        <span>帳單</span>
        <span className="me">帳號 ▾</span>
      </div>
      {" "}
      <div className="wrap">
        {" "}
        <h2>shop.example 的 DNS 紀錄</h2>
        {" "}
        <p className="hint">修改後通常幾分鐘內生效，最久可能要數小時。</p>
        {" "}
        <table>
          <thead>
            <tr>
              <th>類型</th>
              <th>名稱</th>
              <th>內容</th>
              <th />
            </tr>
          </thead>
          <tbody id="rows">
            <tr>
              <td>
                <span className="t">A</span>
              </td>
              <td>@</td>
              <td>34.120.8.15</td>
              <td />
            </tr>
            <tr>
              <td>
                <span className="t">CNAME</span>
              </td>
              <td>www</td>
              <td>shop.example</td>
              <td />
            </tr>
          </tbody>
        </table>
        {" "}
        <form id="form" className="add">
          {" "}
          <div className="f">
            <label>類型</label>
            <select id="type">
              <option value="TXT">TXT</option>
              <option value="CNAME">CNAME</option>
              <option value="A">A</option>
              <option value="MX">MX</option>
            </select>
          </div>
          {" "}
          <div className="f">
            <label>名稱</label>
            <input id="name" placeholder="@ 或前綴" />
          </div>
          {" "}
          <div className="f grow">
            <label>內容</label>
            <input id="value" placeholder="紀錄的值" />
          </div>
          {" "}
          <button id="add" type="submit">＋ 新增紀錄</button>
          {" "}
        </form>
        {" "}
        <p className="saved" id="saved" />
        {" "}
      </div>
      {" "}
    </>
  )
}
