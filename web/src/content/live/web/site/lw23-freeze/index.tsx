// lw23-freeze:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "山屋訂位"
export { css, js }

export default function Lw23Freeze() {
  return (
    <>
      {" "}
      <div className="app">
        {" "}
        <div className="page" id="page">
          {" "}
          <header className="top">
            <div className="brand">雲杉山屋</div>
            <span className="sub">線上訂位</span>
          </header>
          {" "}
          <div className="query">
            {" "}
            <div className="q-field">
              <span className="q-label">入住日期</span>
              <span className="q-val">11/22（六）</span>
            </div>
            {" "}
            <div className="q-field">
              <span className="q-label">人數</span>
              <span className="q-val">2 人</span>
            </div>
            {" "}
            <button id="search">查詢空位</button>
            {" "}
          </div>
          {" "}
          <div className="result" id="result">
            <p className="idle">選好日期後，按「查詢空位」。</p>
          </div>
          {" "}
        </div>
        {" "}
        <aside className="back" id="back">
          {" "}
          <div className="b-title">
            {"幕後：時間軸 "}
            <small>網頁和伺服器之間發生的事</small>
          </div>
          {" "}
          <div className="lanes">
            <span>網頁</span>
            <span>伺服器</span>
          </div>
          {" "}
          <div className="timeline" id="timeline">
            <p className="t-empty">還沒有請求</p>
          </div>
          {" "}
          <div className="server" id="server">
            {" "}
            <div className="s-title">伺服器（由老師扮演）</div>
            {" "}
            <div className="s-btns">
              {" "}
              <button className="sb ok" id="ok">回傳結果</button>
              {" "}
              <button className="sb fail" id="fail">回傳錯誤</button>
              {" "}
              <button className="sb wait" id="wait">⏱ 過了 10 秒</button>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#result" />
        <button data-hl="#timeline" />
        <button data-hl="#server" />
        <button data-hl="#rooms" />
        <button data-hl="#err" />
        <button data-hl="#slow" />
      </div>
      {" "}
    </>
  )
}
