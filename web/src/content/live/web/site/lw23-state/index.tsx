// lw23-state:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森選物"
export { css, js }

export default function Lw23State() {
  return (
    <>
      {" "}
      <div className="app" id="app">
        {" "}
        <div className="page" id="page">
          {" "}
          <header className="top" id="top">
            {" "}
            <button className="menu" id="menu" aria-label="選單">
              <i />
              <i />
              <i />
            </button>
            {" "}
            <div className="brand" id="brand">小森選物</div>
            {" "}
            <div className="right">
              <button className="login" id="login">登入</button>
              <span className="cart" id="cart">
                {"購物車 "}
                <b id="count">0</b>
              </span>
            </div>
            {" "}
            <nav className="drawer" id="drawer" hidden>
              <a>新品</a>
              <a>杯盤</a>
              <a>布品</a>
              <a>關於我們</a>
            </nav>
            {" "}
          </header>
          {" "}
          <div className="product">
            {" "}
            <div className="pic">
              <span className="cup" />
            </div>
            {" "}
            <div className="pinfo">
              {" "}
              <h1>手作陶杯</h1>
              {" "}
              <p className="desc">手拉坯，每一個釉色都略有不同。</p>
              {" "}
              <p className="price">NT$ 680</p>
              {" "}
              <button className="add" id="add">加入購物車</button>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <aside className="panel" id="panel">
          {" "}
          <div className="p-title">
            {"狀態 "}
            <small>幕後：網頁此刻記得的事</small>
          </div>
          {" "}
          <div className="st" id="st-cart">
            <span className="box">cartCount</span>
            <span className="lab">購物車數量</span>
            <span className="eq">＝</span>
            <b className="v" id="v-cart">0</b>
          </div>
          {" "}
          <div className="st" id="st-login">
            <span className="box">isLoggedIn</span>
            <span className="lab">是否登入</span>
            <span className="eq">＝</span>
            <b className="v" id="v-login">否</b>
          </div>
          {" "}
          <div className="st" id="st-menu">
            <span className="box">isMenuOpen</span>
            <span className="lab">選單是否展開</span>
            <span className="eq">＝</span>
            <b className="v" id="v-menu">否</b>
          </div>
          {" "}
          <div className="arrow">狀態改變 ↓ 照著狀態重新畫</div>
          {" "}
          <div className="renders" id="renders">
            {"畫面已更新 "}
            <b id="v-renders">0</b>
            {" 次"}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#panel" />
        <button data-hl="#st-cart" />
        <button data-hl="#st-login" />
        <button data-hl="#st-menu" />
        <button data-hl="#cart" />
        <button data-hl="#renders" />
        <button data-hl="#page" />
        <button data-hl="#brand" />
      </div>
      {" "}
    </>
  )
}
