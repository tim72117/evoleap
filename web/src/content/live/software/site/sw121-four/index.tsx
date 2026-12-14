// sw121-four:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "四要素拼一拼"
export { css, js }

export default function Sw121Four() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">同一件事，問兩次</div>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="bg">＋ 背景</button>
            {" "}
            <button className="btn" id="task">＋ 任務</button>
            {" "}
            <button className="btn" id="limit">＋ 限制</button>
            {" "}
            <button className="btn" id="fmt">＋ 格式</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="card v1">
          {" "}
          <span className="tag">第一次</span>
          {" "}
          <span className="q">幫我寫訊息問老闆預約系統的細節。</span>
          {" "}
          <span className="tag r miss">AI 不知道老闆是誰、要問哪些、要多短</span>
          {" "}
        </div>
        {" "}
        <div className="slots">
          {" "}
          <div className="slot bg" id="s-bg">
            <div className="sh">背景</div>
            <div className="sq muted">對方是誰？在什麼情況？</div>
            <div className="sa">老闆很忙，習慣用 LINE 簡短回覆</div>
          </div>
          {" "}
          <div className="slot task" id="s-task">
            <div className="sh">任務</div>
            <div className="sq muted">要做什麼？根據什麼？</div>
            <div className="sa">根據剛才列出的不清楚之處，寫一則訊息</div>
          </div>
          {" "}
          <div className="slot limit" id="s-limit">
            <div className="sh">限制</div>
            <div className="sq muted">範圍多大？不要什麼？</div>
            <div className="sa">只問最重要的幾題</div>
          </div>
          {" "}
          <div className="slot fmt" id="s-fmt">
            <div className="sh">格式</div>
            <div className="sq muted">做出來長什麼樣子？</div>
            <div className="sa">他選選項就能回</div>
          </div>
          {" "}
        </div>
        {" "}
        <div className="card v2">
          {" "}
          <span className="tag g">第二次</span>
          {" "}
          <span className="q">
            重寫：
            <span className="seg bg">老闆很忙，習慣用 LINE 簡短回覆。</span>
            <span className="seg task">根據剛才列出的不清楚之處，寫一則</span>
            <span className="seg fmt">他選選項就能回的</span>
            <span className="seg task">訊息，</span>
            <span className="seg limit">只問最重要的幾題。</span>
            <span className="caret" />
          </span>
          {" "}
          <div className="count muted">
            <span className="n">0</span>
            {" / 4 個要素 · 每個一句話就夠"}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
