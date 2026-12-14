// lt-life-tools-T1-1-split-v4:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分帳計算機"
export { css, js }

export default function LtLifeToolsT11SplitV4() {
  return (
    <>
      {" "}
      <main className="wrap" id="app" data-v="4">
        {" "}
        <h1>分帳計算機</h1>
        {" "}
        <p className="sub">輸入金額和人數，馬上知道每人付多少</p>
        {" "}
        <section className="card">
          {" "}
          <label className="f">
            總金額（元）
            <input id="amount" type="number" inputMode="decimal" placeholder="例如 2350" />
          </label>
          {" "}
          <label className="f">
            人數
            <input id="people" type="number" inputMode="numeric" placeholder="例如 4" />
          </label>
          {" "}
          <label className="check">
            <input id="fee" type="checkbox" />
            {" 加收 10% 服務費"}
          </label>
          {" "}
          <div className="result" id="result">
            {" "}
            <div className="k">
              每人應付
              <span className="tag" id="fee-tag">未含服務費</span>
            </div>
            {" "}
            <div className="big" id="each">—</div>
            {" "}
            <div className="line" id="extra">多收 — 元</div>
            {" "}
          </div>
          {" "}
          <div className="msg gone" id="msg" role="alert" />
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
