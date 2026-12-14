// fs3-4k-mcp:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "MCP：AI 的轉接頭"
export { css, js }

export default function Fs34kMcp() {
  return (
    <>
      {" "}
      <div className="page" data-v="eye" data-hi="none" data-g="0">
        {" "}
        <nav>
          <button type="button" data-set="v=eye">少了什麼</button>
          <button type="button" data-set="v=plug">轉接頭</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=eye">
          {" "}
          <div className="ttl">AI 本來看不到網頁</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="can">✓ 讀寫檔案　✓ 跑指令</div>
            {" "}
            <div className="card" data-k="cant">
              ✗ 網頁打開長什麼樣
              <br />
              ✗ 按了按鈕有沒有反應
            </div>
            {" "}
            <div className="muted">上一堂，是你當它的眼睛</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=plug">
          {" "}
          <div className="ttl">MCP：給 AI 一個轉接頭</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">🤖 AI 程式助手</div>
            {" "}
            <div className="muted" data-if="g=2|3">↓「打開 localhost:5173」</div>
            {" "}
            <div className="card" data-k="plug">
              {"🔌 MCP 連接器 chrome-devtools "}
              <span className="tag y" data-if="g=0">還沒插上</span>
              <span className="tag g" data-if="g=1|2|3">接上了</span>
            </div>
            {" "}
            <div className="card" data-k="win">
              🧪 另一個瀏覽器視窗
              <div className="muted">AI 專用、乾淨的</div>
            </div>
            {" "}
            <div className="muted" data-if="g=3">↑「Console 有 1 個錯誤」＋截圖</div>
            {" "}
            <div className="card" data-k="mine">
              🙋 你平常用的瀏覽器（登入了信箱、銀行）
              <span className="tag r">不在這條線上</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="g=1" data-if="g=0">插上連接器</button>
            <button className="chip" data-set="g=2" data-if="g=1">AI 下指令</button>
            <button className="chip" data-set="g=3" data-if="g=2">回報結果</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">MCP：讓 AI 接上外部工具</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">瀏覽器、資料庫、設計稿……都有各自的連接器</div>
            {" "}
            <div className="card" data-k="safe">
              AI 操作的是另外開的
              <b>乾淨視窗</b>
              <div className="muted">沒有登入你的帳號；不要把密碼交給它</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=eye" />
          <button data-set="hi=can" />
          <button data-set="hi=cant" />
          <button data-set="v=plug" />
          <button data-set="g=1" />
          <button data-set="hi=plug" />
          <button data-set="g=2" />
          <button data-set="g=3" />
          <button data-set="hi=win" />
          <button data-set="hi=mine" />
          <button data-set="v=end" />
          <button data-set="hi=none" />
          <button data-set="hi=safe" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
