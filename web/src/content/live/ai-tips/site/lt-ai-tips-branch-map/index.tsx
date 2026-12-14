// lt-ai-tips-branch-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分岔"
export { css, js }

export default function LtAiTipsBranchMap() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          <div className="ttl">分岔：從同一個起點，同時走好幾條路</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">起點</button>
            <button className="tab" data-go="2">分出兩條</button>
            <button className="tab" data-go="3">各有一份檔案</button>
            <button className="tab" data-go="4">選一條</button>
          </div>
        </div>
        {" "}
        <svg className="tree" viewBox="0 0 1200 520" aria-hidden="true">
          {" "}
          <g className="r2" stroke="#9aa3ad" strokeWidth="6" fill="none" strokeLinecap="round">
            {" "}
            <path d="M330 260 C 460 260, 470 130, 600 130" />
            {" "}
            <path d="M330 260 C 460 260, 470 390, 600 390" />
            {" "}
          </g>
          {" "}
          <g className="r4">
            <path className="keep" d="M900 130 L 1080 130" stroke="#1f8a5b" strokeWidth="6" fill="none" strokeDasharray="2 14" strokeLinecap="round" />
          </g>
          {" "}
        </svg>
        {" "}
        <div className="node start r1">
          <b>起點</b>
          <span>目前的對話：網站已經做好</span>
          <span>📁 一份網站檔案</span>
        </div>
        {" "}
        <div className="node a r2">
          <b>分支 A：溫暖手作風</b>
          <span>帶著起點的對話</span>
          <span className="cp r3">📁 自己的一份檔案</span>
        </div>
        {" "}
        <div className="node b r2">
          <b>分支 B：簡約風</b>
          <span>帶著起點的對話</span>
          <span className="cp r3">📁 自己的一份檔案</span>
        </div>
        {" "}
        <div className="pick r4">
          ✓ 留下這一版
          <br />
          <small>另一條可以收起來</small>
        </div>
        {" "}
        <div className="dim r4" />
        {" "}
      </div>
      {" "}
    </>
  )
}
