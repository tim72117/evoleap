// fs30-4k-desk:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 的工作桌"
export { css, js }

export default function Fs304kDesk() {
  return (
    <>
      {" "}
      <div className="page" data-v="notes" data-hi="none" data-n="0" data-m="0">
        {" "}
        <nav>
          <button type="button" data-set="v=notes">便條</button>
          <button type="button" data-set="v=desk">工作桌</button>
          <button type="button" data-set="v=fix">摘要</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=notes">
          {" "}
          <div className="ttl">今天和 AI 說好的事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="lost" data-if="n=1|2|3">不要改到結帳頁</div>
            {" "}
            <div className="card" data-if="n=1|2|3|4">主色用深綠</div>
            {" "}
            <div className="card" data-if="n=2|3|4">修 header 間距</div>
            {" "}
            <div className="card" data-if="n=3|4">貼了一大段錯誤訊息、讀了 12 個檔案</div>
            {" "}
            <div className="card" data-k="fell" data-if="n=4">✗「不要改到結帳頁」從桌邊滑下去了</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=desk">
          {" "}
          <div className="ttl">工作桌只有這麼大</div>
          {" "}
          <div className="sub">AI 每次回答，都要把整段對話攤在桌上看</div>
          {" "}
          <div className="desk" data-k="desk">
            {" "}
            <div className="card y" data-k="dec">
              <div data-if="m=0|1|2">決定：主色用深綠</div>
              <div data-if="m=0|1|2">決定：不要改到結帳頁</div>
              <div data-if="m=1|2" className="muted">快看不清了</div>
              <div data-if="m=3" className="muted">（兩張決定被擠掉了）</div>
            </div>
            {" "}
            <div className="card">修 header 的間距</div>
            {" "}
            <div className="card" data-if="m=1|2|3">貼了一大段錯誤訊息</div>
            {" "}
            <div className="card" data-if="m=2|3">又貼一段、讀了 12 個檔案</div>
            {" "}
            <div className="card" data-if="m=3">改了 6 個檔案</div>
            {" "}
          </div>
          {" "}
          <div className="msg me" data-k="now" data-if="m=3">幫我順便調一下結帳頁</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fix">
          {" "}
          <div className="ttl">PROGRESS.md（進度摘要）</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="p1">
              <span className="tag ">進度</span>
              {" header 改好了，商品頁做一半"}
            </div>
            {" "}
            <div className="card" data-k="p2">
              <span className="tag y">決定</span>
              {" 主色深綠；不要改結帳頁"}
            </div>
            {" "}
            <div className="card" data-k="p3">
              <span className="tag g">待辦</span>
              {" 商品頁價格排版、手機版檢查"}
            </div>
            {" "}
            <div className="card" data-k="p4">
              <span className="tag r">注意</span>
              {" npm test 有一個舊測試本來就失敗"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">什麼時候該換新對話？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="t1">它開始重複問你答過的問題</div>
            {" "}
            <div className="card" data-k="t2">它違反你們說好的事</div>
            {" "}
            <div className="card" data-k="t3">一件事做完，要換下一件</div>
            {" "}
          </div>
          {" "}
          <div className="muted">先寫摘要，帶到一張乾淨的新桌子</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=fell" />
          <button data-set="v=desk" />
          <button data-set="hi=desk" />
          <button data-set="hi=dec" />
          <button data-set="m=1" />
          <button data-set="m=2" />
          <button data-set="m=3" />
          <button data-set="hi=now" />
          <button data-set="v=fix" />
          <button data-set="hi=p1" />
          <button data-set="hi=p3" />
          <button data-set="hi=p4" />
          <button data-set="hi=p2" />
          <button data-set="v=end" />
          <button data-set="hi=t2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
