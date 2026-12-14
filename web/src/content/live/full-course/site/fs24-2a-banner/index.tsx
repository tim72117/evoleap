// fs24-2a-banner:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙"
export { css, js }

export default function Fs242aBanner() {
  return (
    <>
      {" "}
      <div className="page" data-v="b" data-hi="none" data-r="0">
        {" "}
        <section data-if="v=b">
          {" "}
          <div className="card">
            <b>🥐 小森烘焙</b>
            <br />
            <span className="muted">每天早上七點，新鮮出爐</span>
          </div>
          {" "}
          <div className="row mt" data-k="status">
            <span>送出的資料 · 分析（GA4）</span>
            <span>
              <span className="tag y" data-if="r=0">等待同意</span>
              <span className="tag g" data-if="r=1">0 個請求</span>
            </span>
          </div>
          {" "}
          <div className="row">
            <span>草莓蛋糕</span>
            <span>NT$580</span>
          </div>
          <div className="row">
            <span>可頌（6 入）</span>
            <span>NT$270</span>
          </div>
          {" "}
          <div className="card mt" data-if="r=0">
            <b>🍪 我們使用 Cookie</b>
            <br />
            {"分析用的要你同意才會使用\n"}
            <div className="chips mt">
              <button className="btn" id="reject" data-set="r=1">全部拒絕</button>
              <button className="btn ghost">設定</button>
              <button className="btn">全部接受</button>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=b" />
          <button data-set="hi=status" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
