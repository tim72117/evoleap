// fs23-2k-funnel:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "先想問題"
export { css, js }

export default function Fs232kFunnel() {
  return (
    <>
      {" "}
      <div className="page" data-v="all" data-hi="none" data-a="0" data-n="0" data-m="0" data-d="0" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=all">全部都記？</button>
          <button type="button" data-set="v=fun">問題與漏斗</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=all">
          {" "}
          <div className="msg me">幫我把網站上所有動作都記下來，之後再來分析。</div>
          {" "}
          <div className="msg" data-if="a=1|2">可以！點擊、捲動、滑鼠停留時間、每個欄位的輸入都記下來，總共 86 種事件。</div>
          {" "}
          <div className="card" data-k="mess" data-if="a=2">
            <b>86 種事件之後……</b>
            <br />
            報表一大堆，卻回答不了「為什麼沒人下單」；名稱亂取，三個月後自己也看不懂
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fun">
          {" "}
          <div className="card" data-k="q">
            <b>要回答的問題</b>
            <br />
            來看商品的人，卡在哪一步沒下單？
          </div>
          <div className="mt">
            <div className="row" data-k="r1" data-if="n=1|2|3|4|5|6">
              <span>
                {"① 進站 "}
                <span className="mono">page_view</span>
              </span>
              <span data-if="m=1">
                <b>1,000</b>
              </span>
            </div>
            <div className="row" data-k="r2 drop" data-if="n=2|3|4|5|6">
              <span>
                {"② 看商品 "}
                <span className="mono">view_item</span>
              </span>
              <span data-if="m=1">
                <b>620</b>
              </span>
            </div>
            <div className="row" data-k="r3 drop" data-if="n=3|4|5|6">
              <span>
                {"③ 加入購物車 "}
                <span className="mono">add_to_cart</span>
              </span>
              <span data-if="m=1">
                <b>180</b>
              </span>
            </div>
            <div className="row" data-k="r4" data-if="n=4|5|6">
              <span>
                {"④ 開始結帳 "}
                <span className="mono">begin_checkout</span>
              </span>
              <span data-if="m=1">
                <b>90</b>
              </span>
            </div>
            <div className="row" data-k="r5" data-if="n=5|6">
              <span>
                {"⑤ 完成訂單 "}
                <span className="mono">purchase</span>
              </span>
              <span data-if="m=1">
                <b>54</b>
              </span>
            </div>
          </div>
          <div className="card" data-k="lost" data-if="d=1">
            <span className="tag r">71% 在這裡離開</span>
            {" 看商品 620 → 加入購物車 180"}
          </div>
          <div className="muted mt" data-k="no" data-if="x=1">不用記：滑鼠移到哪、每一次捲動……回答不了這個問題，記了只是雜訊</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一個問題，一條漏斗</div>
          {" "}
          <div className="col">
            <div className="card" data-k="o">問題 → 步驟 → 事件（標準名稱）→ 看哪一步掉最多</div>
            {" "}
            <div className="card" data-k="hw">
              <b>換你設計</b>
              <br />
              想一個你想回答的問題，拆成 3–5 個步驟，每步寫一個事件名稱
              <br />
              <span className="muted">例如：填聯絡表單的人從哪裡來？註冊的人有沒有回來第二次？</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="a=1" />
          <button data-set="a=2" />
          <button data-set="hi=mess" />
          <button data-set="v=fun" />
          <button data-set="hi=q" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="n=5" />
          <button data-set="hi=r2" />
          <button data-set="m=1" />
          <button data-set="d=1" />
          <button data-set="hi=drop" />
          <button data-set="hi=lost" />
          <button data-set="x=1" />
          <button data-set="hi=no" />
          <button data-set="v=end" />
          <button data-set="hi=o" />
          <button data-set="hi=hw" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
