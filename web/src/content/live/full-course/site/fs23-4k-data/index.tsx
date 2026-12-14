// fs23-4k-data:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "數字會說話，也會騙人"
export { css, js }

export default function Fs234kData() {
  return (
    <>
      {" "}
      <div className="page" data-v="chart" data-hi="none" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=chart">老闆的圖</button>
          <button type="button" data-set="v=fair">怎麼比</button>
          <button type="button" data-set="v=src">數字來源</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=chart">
          {" "}
          <div className="msg" data-k="boss">老闆：試吃影片看的人越多，訂單就越多！以後每天拍三支！</div>
          <div className="sub">
            <span style={{ color: "#7b4fc9" }}>■ 影片觀看</span>
            {"　"}
            <span style={{ color: "#1b7a50" }}>■ 訂單</span>
            （去年 11–12 月）
          </div>
          <svg viewBox="0 0 360 150" className="chart">
            <rect x="200" y="4" width="120" height="140" fill="#fde7e7" data-if="x=1" />
            {" "}
            <polyline points="10,120 60,115 110,118 160,105 210,70 260,35 300,45 350,105" fill="none" stroke="#7b4fc9" strokeWidth="4" />
            {" "}
            <polyline points="10,135 60,132 110,134 160,122 210,92 260,55 300,65 350,120" fill="none" stroke="#1b7a50" strokeWidth="4" />
            {" "}
            <text x="260" y="18" fontSize="13" textAnchor="middle" fill="#b73636" data-if="x=1">聖誕節前兩週</text>
          </svg>
          <div className="card" data-k="corr" data-if="x=0">兩件事一起變 = 「相關」</div>
          <div className="card" data-k="xmas" data-if="x=1">
            聖誕節
            <b>同時</b>
            推高了兩條線
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fair">
          {" "}
          <div className="ttl">比較公平的做法</div>
          {" "}
          <div className="col">
            <div className="card" data-k="half">找一段沒有節日的時間，一半的日子發影片、一半不發，比較訂單</div>
            {" "}
            <div className="card" data-k="seen">或比較「看過影片」和「沒看過」的人，下單率差多少</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=src">
          {" "}
          <div className="ttl">上週的訂單，到底幾筆？</div>
          {" "}
          <div className="g2">
            <div className="card" data-k="db">
              訂單資料庫
              <br />
              <span className="big">256</span>
              <br />
              <span className="muted">每一筆都在</span>
            </div>
            <div className="card" data-k="ga">
              GA4 的 purchase
              <br />
              <span className="big">212</span>
              <br />
              <span className="muted">少了 17%</span>
            </div>
          </div>
          {" "}
          <div className="card mt" data-k="why">GA4 會漏：擋廣告的外掛、拒絕 Cookie、付款完就關掉</div>
          {" "}
          <div className="card mt" data-k="use">
            算錢、算訂單 → 看資料庫
            <br />
            看來源、趨勢、比例 → GA4 可以
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">看到數字，問三個問題</div>
          {" "}
          <div className="col">
            <div className="card" data-k="q1">這個數字從哪來？</div>
            <div className="card" data-k="q2">它會漏掉什麼？</div>
            <div className="card" data-k="q3">還有沒有別的原因？</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=boss" />
          <button data-set="hi=corr" />
          <button data-set="x=1" />
          <button data-set="hi=xmas" />
          <button data-set="v=fair" />
          <button data-set="hi=half" />
          <button data-set="hi=seen" />
          <button data-set="v=src" />
          <button data-set="hi=ga" />
          <button data-set="hi=why" />
          <button data-set="hi=use" />
          <button data-set="v=end" />
          <button data-set="hi=q3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
