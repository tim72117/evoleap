// lt-life-tools-t3-3-drink-v4:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "飲料團購統計"
export { css, js }

export default function LtLifeToolsT33DrinkV4() {
  return (
    <>
      {" "}
      <div id="app" data-v="4">
        {" "}
        <div className="usage" data-need="4">
          {" "}
          <b>使用方式</b>
          {" "}
          <span>1. 把群組裡的點單訊息貼到左邊，一行一杯：姓名 品項 甜度冰塊 價格</span>
          {" "}
          <span>2. 右邊馬上出現訂購單，按「複製訂購單」貼給店家</span>
          {" "}
          <span>3. 照「每人金額」收錢</span>
          {" "}
        </div>
        {" "}
        <div className="wrap">
          {" "}
          <aside className="controls">
            {" "}
            <div className="h">飲料團購統計</div>
            {" "}
            <div className="box">
              {" "}
              <textarea id="list" placeholder="把點單訊息貼在這裡" />
              {" "}
              <button className="paste" data-paste="ex" aria-label="貼上範例訊息" />
              {" "}
              <button className="paste" data-paste="edge" aria-label="貼上奇怪的訊息" />
              {" "}
            </div>
            {" "}
          </aside>
          {" "}
          <main className="out">
            {" "}
            <section className="order">
              {" "}
              <div className="sh">
                {"給店家的訂購單 "}
                <button className="btn ghost sm" id="copy" data-need="3">複製訂購單</button>
                <span className="copied" id="copied">已複製 ✓</span>
              </div>
              {" "}
              <table id="order" />
              {" "}
            </section>
            {" "}
            <section className="sum">
              {" "}
              <div className="tot">
                <span>總杯數</span>
                <b id="cups">0</b>
              </div>
              {" "}
              <div className="tot">
                <span>總金額</span>
                <b id="money">0</b>
              </div>
              {" "}
            </section>
            {" "}
            <section className="per">
              {" "}
              <div className="sh">每人金額</div>
              {" "}
              <div id="per" className="chips" />
              {" "}
            </section>
            {" "}
            <div className="warns" id="warns" />
            {" "}
          </main>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
