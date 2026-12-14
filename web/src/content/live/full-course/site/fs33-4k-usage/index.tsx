// fs33-4k-usage:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 的用量花在哪裡"
export { css, js }

export default function Fs334kUsage() {
  return (
    <>
      {" "}
      <div className="page" data-v="guess" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=guess">猜猜看</button>
          <button type="button" data-set="v=plan">付費方式</button>
          <button type="button" data-set="v=bars">花在哪</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">請 AI 修一個小 bug，用量大多花在哪？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="a">A. 寫出新的程式碼</div>
            {" "}
            <div className="card" data-k="b">B. 讀檔案和看前面的對話</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=plan">
          {" "}
          <div className="ttl">兩種付費方式</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="p1">
              <b>訂閱方案</b>
              ：每月固定費用，有用量上限
              <div className="muted">用完了要等重置，或升級</div>
            </div>
            {" "}
            <div className="card" data-k="p2">
              <b>用量計費</b>
              ：用多少付多少
              <div className="muted">沒有上限，帳單會跟著長</div>
            </div>
            {" "}
            <div className="card" data-k="both">不管哪一種，都在算「用量」</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bars">
          {" "}
          <div className="ttl">「讀」比「寫」多</div>
          {" "}
          <div className="row" data-k="b1">
            <b>讀很多檔案</b>
            <i style={{ width: "90%" }} />
            <span className="muted">「看看整個專案」：一次幾十個檔</span>
          </div>
          {" "}
          <div className="row" data-k="b2">
            <b>對話拉很長</b>
            <i style={{ width: "75%" }} />
            <span className="muted">每一句都要重看前面全部</span>
          </div>
          {" "}
          <div className="row" data-k="b3">
            <b>貼整份錯誤紀錄</b>
            <i style={{ width: "55%" }} />
            <span className="muted">幾千行，有用的只有幾行</span>
          </div>
          {" "}
          <div className="row" data-k="b4">
            <b>同時開很多個 AI</b>
            <i style={{ width: "45%" }} />
            <span className="muted">每一個各自讀一遍</span>
          </div>
          {" "}
          <div className="row" data-k="b5">
            <b>真的寫程式</b>
            <i style={{ width: "15%" }} />
            <span className="muted">只佔一小部分</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">讀得少，用得少</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="bad">
              <span className="tag r">模糊</span>
              {" 網站怪怪的，幫我看看"}
            </div>
            {" "}
            <div className="card" data-k="good">
              <span className="tag g">清楚</span>
              {" products.css 的 .price 手機寬度會換行；完成條件：390 寬截圖不換行"}
            </div>
            {" "}
            <div className="card" data-k="habit">指出檔案・只貼關鍵錯誤・做完開新對話・講清楚完成條件</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=guess" />
          <button data-set="v=plan" />
          <button data-set="hi=p1" />
          <button data-set="hi=p2" />
          <button data-set="hi=both" />
          <button data-set="v=bars" />
          <button data-set="hi=b5" />
          <button data-set="hi=b1" />
          <button data-set="hi=b2" />
          <button data-set="hi=b3" />
          <button data-set="hi=b4" />
          <button data-set="v=end" />
          <button data-set="hi=bad" />
          <button data-set="hi=good" />
          <button data-set="hi=habit" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
