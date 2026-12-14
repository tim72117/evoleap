// fs33-3k-evid:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "怎麼確認 AI 做了什麼"
export { css, js }

export default function Fs333kEvid() {
  return (
    <>
      {" "}
      <div className="page" data-v="rep" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=rep">結尾報告</button>
          <button type="button" data-set="v=proof">三份證據</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=rep">
          {" "}
          <div className="ttl">一份好的結尾報告</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="did">
              <b>做了什麼</b>
              <br />
              products.css：價格 18px、不換行；新增 price.test.js
            </div>
            {" "}
            <div className="card" data-k="not">
              <b>沒做什麼</b>
              <br />
              結帳頁的價格沒有動
            </div>
            {" "}
            <div className="card" data-k="unv">
              <b>哪裡沒驗證</b>
              <br />
              只在 Chrome 截圖，Safari 沒試
            </div>
            {" "}
            <div className="card" data-k="com">
              commit：
              <span className="mono">a41c2e 調整價格字級</span>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=proof">
          {" "}
          <div className="ttl">三份證據</div>
          {" "}
          <div className="card" data-k="e1">
            <b>diff（差異）</b>
            {"：改了什麼\n"}
            <div className="code">{"- .price { font-size: 22px; }\n+ .price { font-size: 18px; }\n+ .badge { color: red; }"}</div>
          </div>
          {" "}
          <div className="card" data-k="e2" style={{ marginTop: "8px" }}>
            <b>指令紀錄</b>
            ：
            <span className="mono">npm test ✓、rm -rf dist</span>
          </div>
          {" "}
          <div className="card" data-k="e3" style={{ marginTop: "8px" }}>
            <b>commit</b>
            ：存檔點，出問題可以退回
          </div>
          {" "}
          <div className="card" data-k="gap" style={{ marginTop: "8px" }}>
            看不到：
            <b>沒做、沒驗證</b>
            的事
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三分鐘檢查法</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="c1">1. 讀報告</div>
            {" "}
            <div className="card" data-k="c2">2. 對照 diff</div>
            {" "}
            <div className="card" data-k="c3">3. 看指令紀錄有沒有跑測試</div>
            {" "}
            <div className="card" data-k="c4">4. 看「沒驗證」那段，要不要自己試</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=rep" />
          <button data-set="hi=did" />
          <button data-set="hi=com" />
          <button data-set="hi=not" />
          <button data-set="hi=unv" />
          <button data-set="v=proof" />
          <button data-set="hi=e1" />
          <button data-set="hi=e2" />
          <button data-set="hi=e3" />
          <button data-set="hi=gap" />
          <button data-set="v=end" />
          <button data-set="hi=c4" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
