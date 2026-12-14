// lt-ai-tips-resume-when:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "接舊的還是開新的"
export { css, js }

export default function LtAiTipsResumeWhen() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          <div className="ttl">接舊的對話，還是開新的？</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">接舊的</button>
            <button className="tab" data-go="2">開新的</button>
            <button className="tab" data-go="3">去哪裡找</button>
          </div>
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="c old r1">
            <div className="h">↩ 接舊的對話</div>
            <ul>
              <li>同一件事，昨天沒做完</li>
              <li>前面講好的規則、決定還要用</li>
              <li>要 AI 記得剛才改過哪裡</li>
            </ul>
          </div>
          {" "}
          <div className="c new r2">
            <div className="h">＋ 開新的對話</div>
            <ul>
              <li>換一件不相干的事</li>
              <li>對話太長，AI 開始忘記、回答變慢</li>
              <li>（先請 AI 整理摘要，帶著摘要開新的）</li>
            </ul>
          </div>
          {" "}
        </div>
        {" "}
        <div className="where r3">
          {" "}
          <div className="w">
            <b>桌面 App</b>
            <span>左側的對話清單</span>
          </div>
          {" "}
          <div className="w">
            <b>網頁版</b>
            <span>對話紀錄、搜尋</span>
          </div>
          {" "}
          <div className="w">
            <b>終端機</b>
            <span>
              {"繼續的指令，例如 "}
              <i className="mono">claude --continue</i>
            </span>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
