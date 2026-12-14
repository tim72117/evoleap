// fs23-3a-admin:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙 後台"
export { css, js }

export default function Fs233aAdmin() {
  return (
    <>
      {" "}
      <div className="page" data-v="top" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=top">總覽</button>
          <button type="button" data-set="v=todo">需要處理</button>
        </nav>
        {" "}
        <section data-if="v=top">
          {" "}
          <div className="sub">小森烘焙 後台 · 管理員：老闆 · 最近 7 天</div>
          {" "}
          <div className="g2" data-k="kpis">
            <div className="card">
              營收
              <br />
              <b>NT$148,320</b>
              {" "}
              <span className="tag g">▲9%</span>
            </div>
            <div className="card">
              訂單
              <br />
              <b>256</b>
              {" "}
              <span className="tag g">▲21</span>
            </div>
            {" "}
            <div className="card">
              客單價
              <br />
              <b>NT$579</b>
              {" "}
              <span className="tag r">▼2%</span>
            </div>
            <div className="card">
              轉換率
              <br />
              <b>5.4%</b>
              {" "}
              <span className="tag g">▲0.6</span>
            </div>
          </div>
          {" "}
          <div className="card mt">漏斗：進站 4,740 → 看商品 2,890 → 加入購物車 806 → 完成 256</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=todo">
          {" "}
          <div className="card">熱賣：草莓蛋糕 68、可頌 51、巴斯克 37</div>
          {" "}
          <div className="card mt" data-k="todo">
            <b>需要處理</b>
            <br />
            3 筆訂單付款後超過 2 天未出貨
            <br />
            庫存不足：巴斯克乳酪剩 4 個
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=top" />
          <button data-set="hi=kpis" />
          <button data-set="v=todo" />
          <button data-set="hi=todo" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
