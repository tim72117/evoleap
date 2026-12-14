// lw23-loop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森選物 · 商品"
export { css, js }

export default function Lw23Loop() {
  return (
    <>
      {" "}
      <div className="app">
        {" "}
        <aside className="side">
          {" "}
          <div className="s-title">
            {"清單資料 "}
            <small>一筆一筆排好的商品</small>
          </div>
          {" "}
          <div className="data" id="data" />
          {" "}
          <div className="ctl">
            <button id="add-item">＋ 新增一筆</button>
            <button id="clear" className="ghost">清空清單</button>
          </div>
          {" "}
          <div className="rule" id="rule">
            {" "}
            <div className="r-line" id="r-loop">
              <b>重複</b>
              清單裡的每一筆 → 照同一個樣子畫一張卡片
            </div>
            {" "}
            <div className="r-line sub" id="r-stock">
              <b>如果</b>
              庫存是 0 → 顯示「售完」，按鈕不能按
            </div>
            {" "}
            <div className="r-line" id="r-empty">
              <b>如果</b>
              清單是空的 → 顯示「目前沒有商品」
            </div>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
        <main className="page">
          {" "}
          <div className="p-head">
            <h1>本週選物</h1>
            <span className="count" id="count" />
          </div>
          {" "}
          <div className="cards" id="cards" />
          {" "}
        </main>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#data" />
        <button data-hl="#r-loop" />
        <button data-hl="#r-stock" />
        <button data-hl="#count" />
        <button data-hl="#card5" />
        <button data-hl="#rule" />
        <button data-hl="#none" />
      </div>
      {" "}
    </>
  )
}
