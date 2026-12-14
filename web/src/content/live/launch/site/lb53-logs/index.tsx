// lb53-logs:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "紀錄 · 雲端主控台"
export { css, js }

export default function Lb53Logs() {
  return (
    <>
      {" "}
      <div className="top">
        <span className="logo">☁ 雲端主控台</span>
        <span>專案：shop-prod ▾</span>
      </div>
      {" "}
      <div className="main">
        {" "}
        <div className="side">
          <div>Cloud Run</div>
          <div>排程工作</div>
          <div className="cur">紀錄</div>
          <div>機密</div>
        </div>
        {" "}
        <div className="body">
          {" "}
          <h2>紀錄瀏覽</h2>
          {" "}
          <form className="q" id="qf">
            <input id="q" placeholder="篩選條件，例如 severity>=ERROR" />
            <select id="range">
              <option value="1h">最近 1 小時</option>
              <option value="24h">最近 24 小時</option>
            </select>
            <button id="run" type="submit">查詢</button>
          </form>
          {" "}
          <div className="count" id="count">顯示 14,382 行</div>
          {" "}
          <div className="logs" id="logs">
            {" "}
            <div className="l info">
              <span>14:02:10</span>
              <b>INFO</b>
              GET /products/soap 200
            </div>
            {" "}
            <div className="l info">
              <span>14:02:10</span>
              <b>INFO</b>
              GET /cart 200
            </div>
            {" "}
            <div className="l err">
              <span>14:02:11</span>
              <b>ERROR</b>
              付款失敗：缺少設定 PAYMENT_KEY　/checkout/confirm
            </div>
            {" "}
            <div className="l info">
              <span>14:02:11</span>
              <b>INFO</b>
              GET /static/app.js 200
            </div>
            {" "}
            <div className="l info">
              <span>14:02:12</span>
              <b>INFO</b>
              POST /api/cart 200
            </div>
            {" "}
            <div className="l warn">
              <span>14:02:13</span>
              <b>WARN</b>
              圖片載入較慢：hero.webp 1.2s
            </div>
            {" "}
            <div className="l info">
              <span>14:02:14</span>
              <b>INFO</b>
              GET / 200
            </div>
            {" "}
            <div className="l err">
              <span>14:03:40</span>
              <b>ERROR</b>
              付款失敗：缺少設定 PAYMENT_KEY　/checkout/confirm
            </div>
            {" "}
            <div className="l info">
              <span>14:03:41</span>
              <b>INFO</b>
              GET /products 200
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
