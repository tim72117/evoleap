// lw23-ears:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森陶器"
export { css, js }

export default function Lw23Ears() {
  return (
    <>
      {" "}
      <div className="app" id="app">
        {" "}
        <div className="page" id="page">
          {" "}
          <header className="top">
            <div className="brand">小森陶器</div>
            <div className="cart">
              {"購物車 "}
              <b id="count">0</b>
            </div>
          </header>
          {" "}
          <div className="product" id="product">
            {" "}
            <div className="pic">
              <span className="cup" />
            </div>
            {" "}
            <div className="pinfo">
              {" "}
              <h1>手作陶杯</h1>
              {" "}
              <p className="desc">每一個都是手拉坯，釉色略有不同。</p>
              {" "}
              <p className="price">NT$ 680</p>
              {" "}
              <div className="row-btn">
                <button id="add">加入購物車</button>
                <span className="ear" id="add-ear">監聽 click</span>
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <form className="news" id="news">
            {" "}
            <div className="news-title">
              {"訂閱新品通知 "}
              <span className="ear" id="form-ear">監聽 submit</span>
            </div>
            {" "}
            <div className="field">
              <input id="email" type="email" placeholder="你的 Email" autoComplete="off" />
              <span className="ear" id="email-ear">監聽 input</span>
            </div>
            {" "}
            <p className="hint" id="hint" />
            {" "}
            <button id="sub" type="submit">訂閱</button>
            {" "}
            <p className="done" id="done" hidden>訂閱成功，新品上架會通知你。</p>
            {" "}
          </form>
          {" "}
        </div>
        {" "}
        <aside className="back" id="back">
          {" "}
          <div className="back-title">
            {"事件紀錄 "}
            <small>幕後：瀏覽器發出的每一個事件</small>
          </div>
          {" "}
          <div className="chips" id="chips">
            {" "}
            <span className="chip chip-click" data-type="click">
              <b>click</b>
              點擊
            </span>
            {" "}
            <span className="chip chip-input" data-type="input">
              <b>input</b>
              輸入
            </span>
            {" "}
            <span className="chip chip-scroll" data-type="scroll">
              <b>scroll</b>
              捲動
            </span>
            {" "}
            <span className="chip chip-submit" data-type="submit">
              <b>submit</b>
              送出
            </span>
            {" "}
          </div>
          {" "}
          <div className="log-head">
            <span>事件</span>
            <span>發生在</span>
            <span>誰在聽</span>
            <span>做了什麼</span>
          </div>
          {" "}
          <div className="log" id="log">
            <p className="empty" id="empty">還沒有事件發生</p>
          </div>
          {" "}
          <div className="flow" id="flow">
            {" "}
            <span className="fbox">你做了一件事</span>
            <span className="farr">→</span>
            {" "}
            <span className="fbox">事件</span>
            <span className="farr">→</span>
            {" "}
            <span className="fbox">監聽的函式</span>
            <span className="farr">→</span>
            {" "}
            <span className="fbox">畫面改變</span>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#chips" />
        <button data-hl="#latest" />
        <button data-hl=".cart" />
        <button data-hl="#add-ear" />
        <button data-hl="#email-ear" />
        <button data-hl="#hint" />
        <button data-hl=".chip-scroll" />
        <button data-hl=".chip-input" />
        <button data-hl="#flow" />
      </div>
      {" "}
    </>
  )
}
