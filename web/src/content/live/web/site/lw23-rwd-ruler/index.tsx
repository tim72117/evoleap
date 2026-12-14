// lw23-rwd-ruler:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "日日花店"
export { css, js }

export default function Lw23RwdRuler() {
  return (
    <>
      {" "}
      <div className="lw-sw">
        <button type="button" data-sim="phone">手機 390</button>
        <button type="button" data-sim="tablet">平板 768</button>
        <button type="button" data-sim="desktop" className="on">電腦 1100</button>
      </div>
      {" "}
      <div className="sim" id="sim" data-w="desktop">
        {" "}
        <div className="ruler" id="ruler">
          {" "}
          <span className="seg s1">
            手機排法
            <small>窄於 600px</small>
          </span>
          {" "}
          <span className="cut">600</span>
          {" "}
          <span className="seg s2">
            平板排法
            <small>600–999px</small>
          </span>
          {" "}
          <span className="cut">1000</span>
          {" "}
          <span className="seg s3">
            電腦排法
            <small>1000px 以上</small>
          </span>
          {" "}
        </div>
        {" "}
        <header className="top" id="top">
          {" "}
          <div className="brand">日日花店</div>
          {" "}
          <button className="menu-btn" id="menu-btn" aria-label="選單">
            <i />
            <i />
            <i />
          </button>
          {" "}
          <nav className="nav" id="nav">
            <a href="#">首頁</a>
            <a href="#">花束</a>
            <a href="#">盆栽</a>
            <a href="#">訂花</a>
            <a href="#">聯絡我們</a>
          </nav>
          {" "}
        </header>
        {" "}
        <div className="layout" id="layout">
          {" "}
          <main className="main" id="main">
            {" "}
            <section className="hero" id="hero">
              {" "}
              <div className="hero-art">
                <span className="bloom b1" />
                <span className="bloom b2" />
                <span className="bloom b3" />
              </div>
              {" "}
              <div className="hero-text">
                {" "}
                <h1>把今天的心情，包成一束花</h1>
                {" "}
                <p>市區當日配送，下午兩點前訂購。</p>
                {" "}
                <a className="cta" href="#">開始訂花</a>
                {" "}
              </div>
              {" "}
            </section>
            {" "}
            <div className="sec-head">
              <h2>本週花束</h2>
              <span className="cols" id="cols" />
            </div>
            {" "}
            <div className="grid" id="grid">
              {" "}
              <div className="card">
                <div className="art a1" />
                <div className="info">
                  <b>粉色晨光</b>
                  <span>NT$ 880</span>
                </div>
              </div>
              {" "}
              <div className="card">
                <div className="art a2" />
                <div className="info">
                  <b>向日葵小束</b>
                  <span>NT$ 650</span>
                </div>
              </div>
              {" "}
              <div className="card">
                <div className="art a3" />
                <div className="info">
                  <b>白色桔梗</b>
                  <span>NT$ 980</span>
                </div>
              </div>
              {" "}
              <div className="card">
                <div className="art a4" />
                <div className="info">
                  <b>紫色薰衣草</b>
                  <span>NT$ 720</span>
                </div>
              </div>
              {" "}
              <div className="card">
                <div className="art a5" />
                <div className="info">
                  <b>橘色玫瑰</b>
                  <span>NT$ 1,080</span>
                </div>
              </div>
              {" "}
              <div className="card">
                <div className="art a6" />
                <div className="info">
                  <b>綠意乾燥花</b>
                  <span>NT$ 560</span>
                </div>
              </div>
              {" "}
            </div>
            {" "}
          </main>
          {" "}
          <aside className="aside" id="aside">
            {" "}
            <h3>本週推薦</h3>
            {" "}
            <p className="pick">
              <span className="dot" />
              母親節預購開始
            </p>
            {" "}
            <p className="pick">
              <span className="dot" />
              花束加購小卡 NT$ 30
            </p>
            {" "}
            <p className="pick">
              <span className="dot" />
              滿 1,500 免運費
            </p>
            {" "}
          </aside>
          {" "}
        </div>
        {" "}
        <footer className="foot">日日花店 · 週一到週六 10:00–19:00</footer>
        {" "}
      </div>
      {" "}
    </>
  )
}
