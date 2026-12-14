// sfc251-share:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分享預覽檢查"
export { css, js }

export default function Sfc251Share() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <div className="ttl">分享預覽檢查</div>
        {" "}
        <div className="sub">貼上網址，看社群平台抓到什麼</div>
        {" "}
        <div className="bar">
          <div className="in mono">https://komori-bakery.example/menu</div>
          <button className="btn" id="fetch">重新抓取</button>
        </div>
        {" "}
        <div className="row">
          {" "}
          <div className="card prev" id="before">
            {" "}
            <div className="lbl">抓到的卡片</div>
            {" "}
            <div className="ogimg empty">沒有圖片</div>
            {" "}
            <div className="ogt">komori-bakery.example</div>
            {" "}
            <div className="ogd muted">（沒有描述）</div>
            {" "}
          </div>
          {" "}
          <div className="card prev gone" id="after">
            {" "}
            <div className="lbl">抓到的卡片</div>
            {" "}
            <div className="ogimg">
              <svg viewBox="0 0 200 120" width="100%" height="100%">
                <rect width="200" height="120" fill="#f7e3c4" />
                <ellipse cx="100" cy="72" rx="70" ry="30" fill="#c98a4b" />
                <ellipse cx="100" cy="64" rx="62" ry="24" fill="#e0a865" />
                <path d="M60 58 q10 -10 20 0 M90 54 q10 -10 20 0 M120 58 q10 -10 20 0" stroke="#a8692f" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
            </div>
            {" "}
            <div className="ogt">本週麵包菜單｜小森烘焙</div>
            {" "}
            <div className="ogd">每天早上七點出爐，線上預約、到店取貨。</div>
            {" "}
          </div>
          {" "}
          <div className="col card">
            {" "}
            <div className="lbl">抓到的標籤</div>
            {" "}
            <table className="t" id="tags-before">
              <tbody>
                <tr>
                  <th>標籤</th>
                  <th>狀態</th>
                </tr>
                <tr>
                  <td className="mono">og:title</td>
                  <td>
                    <span className="pill bad">缺少</span>
                  </td>
                </tr>
                <tr>
                  <td className="mono">og:description</td>
                  <td>
                    <span className="pill bad">缺少</span>
                  </td>
                </tr>
                <tr>
                  <td className="mono">og:image</td>
                  <td>
                    <span className="pill bad">缺少</span>
                  </td>
                </tr>
              </tbody>
            </table>
            {" "}
            <table className="t gone" id="tags-after">
              <tbody>
                <tr>
                  <th>標籤</th>
                  <th>狀態</th>
                </tr>
                <tr>
                  <td className="mono">og:title</td>
                  <td>
                    <span className="pill ok">有</span>
                  </td>
                </tr>
                <tr>
                  <td className="mono">og:description</td>
                  <td>
                    <span className="pill ok">有</span>
                  </td>
                </tr>
                <tr>
                  <td className="mono">og:image</td>
                  <td>
                    <span className="pill ok">1200 × 630</span>
                  </td>
                </tr>
              </tbody>
            </table>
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
