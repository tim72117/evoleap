// fs29-3k-eyes:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩雙眼睛"
export { css, js }

export default function Fs293kEyes() {
  return (
    <>
      {" "}
      <div className="page" data-v="note" data-hi="none" data-n="0" data-m="0">
        {" "}
        <nav>
          <button type="button" data-set="v=note">公告</button>
          <button type="button" data-set="v=two">兩雙眼睛</button>
          <button type="button" data-set="v=how">怎麼做</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=note">
          {" "}
          <div className="ttl">店員小葉寫的公告</div>
          <div className="col">
            <div className="card " data-k="memo">
              本週六公休，週日照
              <span data-k="x" data-if="n=0|1">常常</span>
              營業
            </div>
            <div className="card " data-k="sure" data-if="n=1|2">小葉：「我檢查三遍了，沒問題！」</div>
            <div className="card bad" data-k="why" data-if="n=2">「照常常營業」多了一個「常」字。她腦中知道想寫什麼，眼睛就自動讀成那樣</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">同一段改動：結帳打九折</div>
          <div className="col">
            <div className="card " data-k="au">
              <b>寫程式的 AI</b>
              <div className="muted">記得「我想做九折」「我測過一次可以」，看到的是它想寫的</div>
            </div>
            <div className="card " data-k="re" data-if="m=1|2">
              <b>沒看過實作的 AI</b>
              <div className="muted">手上只有 diff（這次改了哪些行：加了什麼、刪了什麼）</div>
            </div>
            <div className="card " data-k="diff" data-if="m=2">
              <div className="code">{"+ if (code === 'FALL10') total *= 0.9  // 沒記錄用過了\n+ total = total - coupon.amount  // 可能變負數"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=how">
          {" "}
          <div className="ttl">請另一個 AI 審查</div>
          <div className="col">
            <div className="card " data-k="s1">1 開一個新的工作階段</div>
            <div className="card " data-k="s2">2 只給它 diff，不給原本的對話</div>
            <div className="card " data-k="s3">3 請它找問題，而不是誇獎</div>
            <div className="card " data-k="s4">4 問題交回寫程式的那一個去修</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">自己寫的錯，自己最難看見</div>
          <div className="col">
            <div className="card " data-k="e1">同一個對話裡叫它檢查，還是帶著原本的想法</div>
            <div className="card " data-k="e2">另開一個，只給 diff</div>
            <div className="card " data-k="e3">背景越少，看得越直接</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">把原本整段對話都貼給審查的 AI，它會比較客觀嗎？</div>
          <div className="col">
            <div className="card " data-k="o0">會，資訊越多越客觀</div>
            <div className="card " data-k="o1">不會，它會跟著原本的想法看</div>
            <div className="card " data-k="o2">沒差，AI 本來就不受影響</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=memo" />
          <button data-set="n=1" />
          <button data-set="hi=sure" />
          <button data-set="hi=x" />
          <button data-set="n=2" />
          <button data-set="hi=why" />
          <button data-set="v=two" />
          <button data-set="hi=au" />
          <button data-set="m=1" />
          <button data-set="hi=re" />
          <button data-set="m=2" />
          <button data-set="hi=diff" />
          <button data-set="v=how" />
          <button data-set="hi=s2" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
