// lw23-messy:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "晴日瑜珈"
export { css, js }

export default function Lw23Messy() {
  return (
    <>
      {" "}
      <div className="app" id="app">
        {" "}
        <header className="top" id="top">
          <div className="brand">晴日瑜珈</div>
          <nav className="nav">
            <a href="#">課表</a>
            <a href="#">老師</a>
            <a href="#">價目</a>
            <a href="#">交通</a>
          </nav>
        </header>
        {" "}
        <section className="intro">
          <h1 className="title">本週課表</h1>
          <p className="lead">一堂 60 分鐘，第一次上課可以免費試上。</p>
        </section>
        {" "}
        <div className="cards" id="cards">
          {" "}
          <div className="card" id="c1">
            {" "}
            <div className="pic p1" />
            {" "}
            <h2 className="h-a">晨間流動</h2>
            {" "}
            <p className="meta">週二 07:00 · 小晴老師</p>
            {" "}
            <p className="desc low" id="low">適合剛起床、身體還有點僵硬的你。</p>
            {" "}
            <button className="b1" id="b1">預約</button>
            {" "}
          </div>
          {" "}
          <div className="card" id="c2">
            {" "}
            <div className="pic p2" />
            {" "}
            <h2 className="h-b">伸展放鬆</h2>
            {" "}
            <p className="meta">週四 19:30 · 阿樹老師</p>
            {" "}
            <p className="desc">下班後的一小時，把肩頸慢慢打開。</p>
            {" "}
            <button className="b2" id="b2">預約</button>
            {" "}
          </div>
          {" "}
          <div className="card" id="c3">
            {" "}
            <div className="pic p3" />
            {" "}
            <h2 className="h-c">核心力量</h2>
            {" "}
            <p className="meta">
              {"週六 10:00 · 小晴老師 "}
              <span className="full">名額已滿</span>
            </p>
            {" "}
            <p className="desc low">練出穩定的腹部與背部力量。</p>
            {" "}
            <button className="b3" id="b3">候補</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <p className="note">
          取消請在上課前 4 小時，
          <span className="warn">逾時恕不退費</span>
          。
        </p>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#cards" />
        <button data-hl="#b1" />
        <button data-hl="#b2" />
        <button data-hl="#b3" />
        <button data-hl=".h-c" />
        <button data-hl="#low" />
        <button data-hl=".warn" />
      </div>
      {" "}
    </>
  )
}
