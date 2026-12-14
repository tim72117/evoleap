// lt-life-tools-T1-1-check:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "自己驗算一次"
export { css, js }

export default function LtLifeToolsT11Check() {
  return (
    <>
      {" "}
      <main className="desk">
        {" "}
        <section className="paper">
          {" "}
          <h1>自己驗算</h1>
          {" "}
          <p className="given">2,350 元 · 4 人 · 加 10% 服務費 · 無條件進位</p>
          {" "}
          <ol className="lines">
            {" "}
            <li data-n="1">
              <span className="eq">
                {"2350 × 1.1 = "}
                <b>2585</b>
              </span>
              <span className="why">先加服務費</span>
            </li>
            {" "}
            <li data-n="2">
              <span className="eq">
                {"2585 ÷ 4 = "}
                <b>646.25</b>
              </span>
              <span className="why">再除以人數</span>
            </li>
            {" "}
            <li data-n="3">
              <span className="eq">
                {"646.25 → "}
                <b>647</b>
              </span>
              <span className="why">無條件進位</span>
            </li>
            {" "}
            <li data-n="4">
              <span className="eq">
                {"647 × 4 = "}
                <b>2588</b>
              </span>
              <span className="why">4 人共收</span>
            </li>
            {" "}
            <li data-n="5">
              <span className="eq">
                {"2588 − 2585 = "}
                <b>3</b>
              </span>
              <span className="why">多收的零頭</span>
            </li>
            {" "}
          </ol>
          {" "}
          <div className="verdict" id="verdict">工具顯示：每人 647 元、多收 3 元　✓ 一樣</div>
          {" "}
          <button id="next" className="next">下一行</button>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
