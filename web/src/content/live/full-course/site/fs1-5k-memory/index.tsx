// fs1-5k-memory:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "每次對話都先讀它"
export { css, js }

export default function Fs15kMemory() {
  return (
    <>
      {" "}
      <div className="page" data-v="without" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=without">沒有說明檔</button>
          <button type="button" data-set="v=with">有 CLAUDE.md</button>
          <button type="button" data-set="v=dont">不要寫的</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=without">
          {" "}
          <div className="ttl">每個新對話都是一張白紙</div>
          {" "}
          <div className="col">
            <div className="card" data-k="d1">
              <b>星期一</b>
              <div className="msg me">記得用繁體中文，不要動 .env</div>
              <div className="msg">好的！</div>
            </div>
            <div className="card" data-k="d2">
              <b>星期三</b>
              <div className="msg me">記得用繁體中文，不要動 .env…</div>
              <div className="msg">好的！</div>
            </div>
            <div className="card" data-k="d3">
              <b>星期五</b>
              <div className="msg me">（忘了說）幫我改首頁</div>
              <div className="msg">Sure! I updated .env and…</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=with">
          {" "}
          <div className="ttl">寫一次，每次都先讀</div>
          {" "}
          <div className="card" data-k="file">
            <b>CLAUDE.md</b>
            <div className="mono">
              - 回覆一律用繁體中文
              <br />
              - 不要修改 .env
              <br />
              - 改完要跑 npm test
            </div>
          </div>
          {" "}
          <div className="col" style={{ marginTop: "8px" }}>
            {" "}
            <div className="card" data-k="w1">
              <span className="tag g">先讀 CLAUDE.md</span>
              <div className="msg me">幫我加營業時間</div>
              <div className="msg">好的，我用繁體中文…</div>
            </div>
            {" "}
            <div className="card" data-k="w3">
              <span className="tag g">先讀 CLAUDE.md</span>
              <div className="msg me">順便改一下 .env</div>
              <div className="msg">專案規定不改 .env，要我告訴你改哪裡嗎？</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=dont">
          {" "}
          <div className="ttl">不要寫進去的東西</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="key">
              <span className="tag r">不要</span>
              {" "}
              <b>密碼與金鑰</b>
              ：它會被讀、可能被上傳
            </div>
            {" "}
            <div className="card" data-k="long">
              <span className="tag r">不要</span>
              {" "}
              <b>很長的文件</b>
              ：放連結就好
            </div>
            {" "}
            <div className="card" data-k="vague">
              <span className="tag r">不要</span>
              {" "}
              <b>模糊的願望</b>
              ：「寫好一點」
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">寫一次，每個新對話都照做</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="what">專案在做什麼</div>
            {" "}
            <div className="card" data-k="rule">慣例</div>
            {" "}
            <div className="card" data-k="ban">禁止事項</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=without" />
          <button data-set="hi=d1" />
          <button data-set="hi=d2" />
          <button data-set="hi=d3" />
          <button data-set="v=with" />
          <button data-set="hi=file" />
          <button data-set="hi=w3" />
          <button data-set="v=dont" />
          <button data-set="hi=key" />
          <button data-set="hi=long" />
          <button data-set="hi=vague" />
          <button data-set="v=end" />
          <button data-set="hi=rule" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
