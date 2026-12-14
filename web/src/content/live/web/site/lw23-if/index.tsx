// lw23-if:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森會員註冊"
export { css, js }

export default function Lw23If() {
  return (
    <>
      {" "}
      <div className="app">
        {" "}
        <div className="page">
          {" "}
          <form className="form" id="form">
            {" "}
            <h1>加入小森會員</h1>
            {" "}
            <label htmlFor="email">Email</label>
            {" "}
            <input id="email" type="email" placeholder="you@example.com" autoComplete="off" />
            {" "}
            <label htmlFor="pw">密碼</label>
            {" "}
            <input id="pw" type="text" placeholder="至少 8 個字" autoComplete="off" />
            {" "}
            <p className="msg" id="msg" />
            {" "}
            <button id="go" type="submit">註冊</button>
            {" "}
          </form>
          {" "}
        </div>
        {" "}
        <aside className="chart" id="chart">
          {" "}
          <div className="c-title">
            {"背後的規則 "}
            <small>按下註冊之後，程式這樣判斷</small>
          </div>
          {" "}
          <div className="flow">
            {" "}
            <div className="node start" id="n-start">按下「註冊」</div>
            {" "}
            <div className="down" id="e-s" />
            {" "}
            <div className="line">
              {" "}
              <div className="node q" id="q1">如果 Email 是空的？</div>
              {" "}
              <div className="yes" id="e-1y">是 →</div>
              {" "}
              <div className="node bad" id="r1">顯示「請填 Email」</div>
              {" "}
            </div>
            {" "}
            <div className="down" id="e-1n">
              <span>否</span>
            </div>
            {" "}
            <div className="line">
              {" "}
              <div className="node q" id="q2">如果 密碼少於 8 個字？</div>
              {" "}
              <div className="yes" id="e-2y">是 →</div>
              {" "}
              <div className="node bad" id="r2">顯示「密碼至少 8 個字」</div>
              {" "}
            </div>
            {" "}
            <div className="down" id="e-2n">
              <span>否</span>
            </div>
            {" "}
            <div className="node good" id="ok">註冊成功</div>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#q1" />
        <button data-hl="#q2" />
        <button data-hl="#msg" />
        <button data-hl="#ok" />
        <button data-hl="#chart" />
      </div>
      {" "}
    </>
  )
}
