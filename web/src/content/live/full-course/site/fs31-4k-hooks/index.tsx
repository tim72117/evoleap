// fs31-4k-hooks:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Hooks 檢查站"
export { css, js }

export default function Fs314kHooks() {
  return (
    <>
      {" "}
      <div className="page" data-v="guess" data-hi="none" data-n="1">
        {" "}
        <nav>
          <button type="button" data-set="v=guess">猜猜看</button>
          <button type="button" data-set="v=flow">檢查站</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">AI 改了十個檔，誰提醒它檢查？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="a">A：每次都在對話裡提醒它</div>
            {" "}
            <div className="card" data-k="b">B：寫進專案規則，希望它記得</div>
            {" "}
            <div className="card" data-k="c">C：讓電腦在它每次改完檔時自動跑檢查</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">每改一次檔，就經過檢查站</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="s1">
              {"AI 改檔 "}
              <span className="mono muted">Edit order.ts</span>
            </div>
            {" "}
            <div className="card" data-k="s2" data-if="n=2|3|4|5">
              {"改檔之後 "}
              <span className="mono muted">PostToolUse</span>
            </div>
            {" "}
            <div className="card" data-k="s3" data-if="n=3|4|5">
              {"自動執行 "}
              <span className="mono muted">prettier・tsc</span>
            </div>
            {" "}
            <div className="card" data-k="loop" data-if="n=4|5">結果交回 AI：order.ts:8 型別錯誤 → 它自己修</div>
            {" "}
            <div className="card" data-k="s5" data-if="n=5">另一站：AI 要結束時（Stop）→ 跑完整測試</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">規則 vs Hooks</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="rule">
              <span className="tag y">規則</span>
              {" 「改完記得跑檢查」：靠 AI 記得"}
            </div>
            {" "}
            <div className="card" data-k="hook">
              <span className="tag g">Hooks</span>
              {" 改完一定跑檢查：電腦自動執行"}
            </div>
            {" "}
            <div className="card" data-k="use">整理格式、檢查型別、跑測試、擋下危險指令</div>
            {" "}
            <div className="card" data-k="fast">改檔後那站要快；完整測試放在要結束時</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=guess" />
          <button data-set="hi=c" />
          <button data-set="v=flow" />
          <button data-set="hi=s1" />
          <button data-set="n=2" />
          <button data-set="hi=s2" />
          <button data-set="n=3" />
          <button data-set="hi=s3" />
          <button data-set="n=4" />
          <button data-set="hi=loop" />
          <button data-set="n=5" />
          <button data-set="hi=s5" />
          <button data-set="v=end" />
          <button data-set="hi=rule" />
          <button data-set="hi=hook" />
          <button data-set="hi=use" />
          <button data-set="hi=fast" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
