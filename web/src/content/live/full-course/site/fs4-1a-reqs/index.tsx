// fs4-1a-reqs:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "REQUIREMENTS.md"
export { css, js }

export default function Fs41aReqs() {
  return (
    <>
      {" "}
      <div className="page" data-v="r" data-hi="none">
        {" "}
        <section data-if="v=r">
          {" "}
          <div className="sub">docs/REQUIREMENTS.md · 第一版</div>
          {" "}
          <div className="ttl">小森烘焙 線上預訂 v1</div>
          {" "}
          <div className="card">
            <b>✅ 功能需求</b>
            <div>手機選麵包、數量 · 選取貨時段（隔天起） · 看到訂單編號 · 店長看今天的訂單</div>
          </div>
          {" "}
          <div className="card" style={{ marginTop: "6px" }}>
            <b>📏 限制</b>
            <div>每月 300 元內 · 兩週上線 · 只有店長管理 · 取貨付現</div>
          </div>
          {" "}
          <div className="card" style={{ marginTop: "6px" }}>
            <b>🚫 這一版不做</b>
            <div>會員與集點 · 外送 · 線上刷卡 · 多國語言</div>
          </div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-k="ok">
            <b>✓ 已和店長確認（3 輪問答）</b>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
