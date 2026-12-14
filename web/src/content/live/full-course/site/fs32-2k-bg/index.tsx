// fs32-2k-bg:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "前景與背景"
export { css, js }

export default function Fs322kBg() {
  return (
    <>
      {" "}
      <div className="page" data-v="wait" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=wait">等待</button>
          <button type="button" data-set="v=cmp">前景背景</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=wait">
          {" "}
          <div className="ttl">等待的二十分鐘</div>
          {" "}
          <div className="msg me">跑完整測試，過了就部署到測試網站</div>
          {" "}
          <div className="code" data-k="run">{"$ npm run test:all && npm run deploy:staging\n執行中……（約 20 分鐘）"}</div>
          {" "}
          <div className="msg" data-k="you" data-if="n=1">你：……還沒好嗎？我什麼都不敢動。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cmp">
          {" "}
          <div className="ttl">同樣 20 分鐘，你在做什麼？</div>
          {" "}
          <div className="card" data-k="fg">
            <span className="tag r">前景</span>
            {" 盯著畫面等……"}
            <span data-if="n=1|2|3|4">什麼都不能做，最後才看結果</span>
          </div>
          {" "}
          <div className="card" data-k="bg" style={{ marginTop: "8px" }} data-if="n=2|3|4">
            <span className="tag g">背景</span>
            {" 測試 → 部署在後面跑"}
            <div>你：寫文案、回客人訊息、改另一個小地方</div>
            <div data-if="n=3|4">🔔 通知：完成</div>
          </div>
          {" "}
          <div className="card" data-k="say" style={{ marginTop: "8px" }} data-if="n=4">先說好跑完回報什麼：過了幾個、失敗在哪、網址</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">什麼適合放背景？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="ex">完整測試、打包部署、大量圖片轉檔、整理一年的訂單</div>
            {" "}
            <div className="card" data-k="rule">要跑好幾分鐘、跑的時候不需要你做決定</div>
            {" "}
            <div className="card" data-k="safe">
              <span className="tag r">注意</span>
              {" 部署正式網站、刪資料，背景也一樣要先問你"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=wait" />
          <button data-set="hi=run" />
          <button data-set="n=1" />
          <button data-set="hi=you" />
          <button data-set="n=0" />
          <button data-set="v=cmp" />
          <button data-set="hi=fg" />
          <button data-set="n=2" />
          <button data-set="hi=bg" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=say" />
          <button data-set="v=end" />
          <button data-set="hi=ex" />
          <button data-set="hi=rule" />
          <button data-set="hi=safe" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
