// lt-ai-tips-resume-memory:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "每段對話是一本筆記本"
export { css, js }

export default function LtAiTipsResumeMemory() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          <div className="ttl">每一段對話，都是一本自己的筆記本</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">昨天那本</button>
            <button className="tab" data-go="2">今天開新的</button>
            <button className="tab" data-go="3">翻回昨天那本</button>
            <button className="tab" data-go="4">寫滿了怎麼辦</button>
          </div>
        </div>
        {" "}
        <div className="desk">
          {" "}
          <div className="book old r1">
            {" "}
            <div className="bt">📒 昨天：小森烘焙網站</div>
            {" "}
            <ul>
              <li>風格：溫暖手作風</li>
              <li>只用 index.html、styles.css</li>
              <li>價格、營業時間先留空，等老闆確認</li>
              <li>做到：營業時間區塊做一半</li>
            </ul>
            {" "}
          </div>
          {" "}
          <div className="book new r2">
            {" "}
            <div className="bt">📓 今天：新的對話</div>
            {" "}
            <div className="emp">（一片空白）</div>
            {" "}
          </div>
          {" "}
          <div className="ai r2">
            🤖 AI 只看得到
            <br />
            <b className="w2">你打開的這一本</b>
          </div>
          {" "}
          <div className="sum r4">
            {" "}
            <div className="bt">📒 寫滿了 → 先請 AI 整理摘要</div>
            {" "}
            <div className="mini">規則 4 條 · 進度 · 下一步</div>
            {" "}
            <div className="arr">⟶ 帶著摘要開新的一本</div>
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
