// lv13-domain:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網域查詢｜教學示範"
export { css, js }

export default function Lv13Domain() {
  return (
    <>
      {" "}
      <header className="top">
        {" "}
        <div className="bar">
          <span className="brand">
            <i>域</i>
            網域商　教學示範
          </span>
          <span className="demo">示範資料，不是真的報價</span>
        </div>
        {" "}
      </header>
      {" "}
      <main>
        {" "}
        <section className="card" id="search">
          {" "}
          <h1>找一個網域</h1>
          {" "}
          <p className="lead">網域 ＝ 子網域．你取的名字．頂級網域。從右邊往左讀。</p>
          {" "}
          <div className="fields">
            {" "}
            <label className="f name">
              <span>你取的名字</span>
              <input id="name" type="text" defaultValue="" placeholder="例如 xiaosen-bakery" autoComplete="off" spellCheck="false" />
            </label>
            {" "}
            <label className="f tld">
              <span>頂級網域</span>
              {" "}
              <select id="tld" defaultValue="example">
                <option value="example">.example</option>
                <option value="com">.com</option>
                <option value="tw">.tw</option>
                <option value="shop">.shop</option>
              </select>
              {" "}
            </label>
            {" "}
            <label className="f sub">
              <input id="www" type="checkbox" />
              <span>加上子網域 www</span>
            </label>
            {" "}
          </div>
          {" "}
          <div className="anatomy" id="anatomy" aria-live="polite">
            {" "}
            <div className="part sub" id="pSub" hidden>
              <b>www</b>
              <small>
                子網域
                <br />
                買了再加
              </small>
            </div>
            {" "}
            <span className="dot" id="dSub" hidden>.</span>
            {" "}
            <div className="part name">
              <b id="pName">你的名字</b>
              <small>你取的名字</small>
            </div>
            {" "}
            <span className="dot">.</span>
            {" "}
            <div className="part tld">
              <b id="pTld">example</b>
              <small>頂級網域</small>
            </div>
            {" "}
          </div>
          {" "}
          <div className="result" id="result" data-state="empty">
            <b>輸入名字，看看有沒有人註冊</b>
            <span>結果是示範，真的要買，以網域商結帳頁為準。</span>
          </div>
          {" "}
        </section>
        {" "}
        <section className="card" id="prices">
          {" "}
          <h2>三家網域商，比哪一個？</h2>
          {" "}
          <div className="ctl">
            {" "}
            <div className="seg" role="group" aria-label="怎麼比">
              {" "}
              <button type="button" id="byFirst" aria-pressed="true">只看第一年</button>
              {" "}
              <button type="button" id="byTotal" aria-pressed="false">看用幾年總共</button>
              {" "}
            </div>
            {" "}
            <label className="yrs" id="yrsBox" hidden>
              {"用 "}
              <select id="years" defaultValue="3">
                <option>1</option>
                <option>2</option>
                <option>3</option>
                <option>4</option>
                <option>5</option>
              </select>
              {" 年"}
            </label>
            {" "}
          </div>
          {" "}
          <ul className="list" id="list" />
          {" "}
          <p className="hint" id="hint" />
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
