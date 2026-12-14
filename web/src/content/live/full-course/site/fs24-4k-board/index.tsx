// fs24-4k-board:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "回饋分類"
export { css, js }

export default function Fs244kBoard() {
  return (
    <>
      {" "}
      <div className="page" data-v="notes" data-hi="none" data-m="0" data-f="0" data-g="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=notes">散落的意見</button>
          <button type="button" data-set="v=form">收集</button>
          <button type="button" data-set="v=cat">分類</button>
          <button type="button" data-set="v=todo">待辦</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=notes">
          {" "}
          <div className="col">
            <div className="card" data-k="n1" data-if="m=0|1">📝 結帳按鈕在手機上按不到（IG 留言）</div>
            {" "}
            <div className="card">📝 希望能用 LINE Pay（門市）</div>
            <div className="card">📝 蛋糕好好吃！（客服信）</div>
            <div className="card" data-k="n4">📝 iPhone 結帳沒反應（電話）</div>
            {" "}
            <div className="card" data-k="lost" data-if="m=1">最重要的那一張不見了</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=form">
          {" "}
          <div className="ttl">收在同一個地方</div>
          {" "}
          <div className="card" data-k="form">
            <b>💬 哪裡可以更好？</b>
            <br />
            <span className="muted">Email（選填）</span>
          </div>
          {" "}
          <div className="card mt" data-k="auto">自動記下：哪一頁、什麼裝置</div>
          {" "}
          <div className="card mt" data-k="shop">門市聽到的，也輸入到同一個地方</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cat">
          {" "}
          <div className="sub">一週收到的回饋</div>
          <div className="row" data-k="f1">
            <span>結帳按鈕被鍵盤擋住</span>
            <span data-if="f=1|2|3|4|5|6">
              <span className="tag r">錯誤</span>
            </span>
          </div>
          <div className="row" data-k="f2">
            <span>希望可以用 LINE Pay</span>
            <span data-if="f=2|3|4|5|6">
              <span className="tag">功能</span>
            </span>
          </div>
          <div className="row" data-k="f3">
            <span>蛋糕超好吃</span>
            <span data-if="f=3|4|5|6">
              <span className="tag g">稱讚</span>
            </span>
          </div>
          <div className="row" data-k="f4">
            <span>iPhone 結帳沒反應</span>
            <span data-if="f=4|5|6">
              <span className="tag r">錯誤</span>
            </span>
          </div>
          <div className="row" data-k="f5">
            <span>看不出蛋糕幾吋</span>
            <span data-if="f=5|6">
              <span className="tag y">內容</span>
            </span>
          </div>
          <div className="row" data-k="f6">
            <span>可以做會員集點嗎</span>
            <span data-if="f=6">
              <span className="tag">功能</span>
            </span>
          </div>
          <div className="card mt" data-k="merge" data-if="g=1">兩則結帳問題是同一件事：合併，次數就是重要程度</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=todo">
          {" "}
          <div className="sub">依影響排序</div>
          {" "}
          <div className="col">
            <div className="card" data-k="p1">1. 修：手機結帳按不到（2 則，影響下單）</div>
            {" "}
            <div className="card" data-k="p2">2. 商品頁加上尺寸（1 則，很容易做）</div>
            {" "}
            <div className="card" data-k="p3">3. 評估 LINE Pay、會員集點（等更多人提再做）</div>
            {" "}
            <div className="card" data-k="vote" data-if="t=1">回饋不是投票：結帳壞掉一個人提就要修</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">收在一起 → 分類 → 合併 → 排序</div>
          {" "}
          <div className="col">
            <div className="card">錯誤 · 功能請求 · 內容 · 稱讚，先修影響最大的</div>
            {" "}
            <div className="card" data-k="hw">
              <b>想一想</b>
              <br />
              回饋表單只能問一題，你會問什麼？要自動記下哪些資訊，客人才不用自己說明？
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="m=1" />
          <button data-set="hi=lost" />
          <button data-set="v=form" />
          <button data-set="hi=form" />
          <button data-set="hi=auto" />
          <button data-set="hi=shop" />
          <button data-set="v=cat" />
          <button data-set="f=1" />
          <button data-set="hi=f1" />
          <button data-set="f=2" />
          <button data-set="hi=f2" />
          <button data-set="f=3" />
          <button data-set="hi=f3" />
          <button data-set="f=4" />
          <button data-set="hi=f4" />
          <button data-set="g=1" />
          <button data-set="hi=merge" />
          <button data-set="f=5" />
          <button data-set="f=6" />
          <button data-set="v=todo" />
          <button data-set="hi=p1" />
          <button data-set="t=1" />
          <button data-set="hi=vote" />
          <button data-set="v=end" />
          <button data-set="hi=hw" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
