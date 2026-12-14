// dn-dns:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "DNS 紀錄｜網域管理"
export { css, js }

export default function DnDns() {
  return (
    <>
      {" "}
      <header className="top">
        <span className="logo">示範網域商</span>
        <span className="crumb">我的網域 › xiaosen-bakery.example › DNS 紀錄</span>
      </header>
      {" "}
      <main>
        {" "}
        <h1>DNS 紀錄</h1>
        {" "}
        <p className="lead">這張表就是網域的電話簿：別人輸入你的網址，會照這裡的紀錄找到網站。</p>
        {" "}
        <div id="banner" className="banner saved" role="status">已儲存</div>
        {" "}
        <div className="tablewrap">
          {" "}
          <table>
            <thead>
              <tr>
                <th>類型</th>
                <th>名稱</th>
                <th>值</th>
                <th>TTL</th>
                <th />
              </tr>
            </thead>
            <tbody id="rows" />
          </table>
          {" "}
        </div>
        {" "}
        <form id="form" className="add">
          {" "}
          <h2>新增紀錄</h2>
          {" "}
          <div className="fields">
            {" "}
            <label>
              類型
              <select id="type">
                <option value="A">A</option>
                <option value="CNAME">CNAME</option>
                <option value="TXT">TXT</option>
                <option value="MX">MX</option>
              </select>
            </label>
            {" "}
            <label>
              名稱
              <input id="name" type="text" placeholder="@ 或 www" autoComplete="off" />
            </label>
            {" "}
            <label className="wide">
              值
              <input id="value" type="text" placeholder="IP 或網址" autoComplete="off" />
            </label>
            {" "}
            <label>
              TTL
              <select id="ttl">
                <option value="300">300（5 分鐘）</option>
                <option value="3600">3600（1 小時）</option>
              </select>
            </label>
            {" "}
          </div>
          {" "}
          <p id="err" className="err" hidden />
          {" "}
          <button id="add" type="button" className="btn ghost">新增這筆</button>
          {" "}
        </form>
        {" "}
        <section id="check" className="check">
          {" "}
          <h2>目前的設定指到哪裡</h2>
          {" "}
          <ul>
            {" "}
            <li id="c-root" />
            {" "}
            <li id="c-www" />
            {" "}
            <li id="c-mail" />
            {" "}
          </ul>
          {" "}
        </section>
        {" "}
        <div className="foot">
          <button id="save" type="button" className="btn">儲存變更</button>
        </div>
        {" "}
      </main>
      {" "}
    </>
  )
}
