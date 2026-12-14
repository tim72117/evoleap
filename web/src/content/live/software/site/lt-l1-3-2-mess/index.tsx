// lt-l1-3-2-mess:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "兩次整理的結果"
export { css }

export default function LtL132Mess() {
  return (
    <>
      {" "}
      <div className="app">
        {" "}
        <div className="bar">
          <h1>同一件事，問了兩次</h1>
          <span className="sub">沒有範本：每次重打提問（課程範例，內容虛構）</span>
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="res bake" id="bake">
            {" "}
            <header>
              <span className="ico">🍰</span>
              小森烘焙 預約系統
            </header>
            {" "}
            <div className="in">
              {" "}
              <h3>需求清單 · 一定要有</h3>
              {" "}
              <ul>
                {" "}
                <li>
                  客人線上預約取貨
                  <span className="t o">原文</span>
                </li>
                {" "}
                <li>
                  每天生日蛋糕上限，滿了不能訂
                  <span className="t o">原文</span>
                </li>
                {" "}
                <li>
                  後台用平板看今天的取貨清單
                  <span className="t o">原文</span>
                </li>
                {" "}
              </ul>
              {" "}
              <h3>需求清單 · 之後再說</h3>
              {" "}
              <ul>
                <li>
                  線上付款
                  <span className="t o">原文</span>
                </li>
                <li>
                  會員集點
                  <span className="t o">原文</span>
                </li>
              </ul>
              {" "}
              <h3>工作項目</h3>
              {" "}
              <ul>
                <li>取貨日期與時段選擇 — 驗收：已滿的時段無法選擇</li>
                <li>當日取貨清單 — 驗收：3 步內看到今天的訂單</li>
              </ul>
              {" "}
              <h3 id="bake-ask">待確認事項</h3>
              {" "}
              <ul>
                <li>通知用簡訊還是 LINE？</li>
              </ul>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="res flower" id="flower">
            {" "}
            <header>
              <span className="ico">💐</span>
              花店 線上訂花
            </header>
            {" "}
            <div className="in">
              {" "}
              <h3>網站功能建議</h3>
              {" "}
              <ul id="flower-list">
                {" "}
                <li>花束展示頁：款式、價格</li>
                {" "}
                <li>選擇送達日期、填卡片內容</li>
                {" "}
                <li>市區外送，運費固定</li>
                {" "}
                <li className="extra" id="flower-extra">會員系統與購物車</li>
                {" "}
                <li>手機查看新訂單</li>
                {" "}
              </ul>
              {" "}
              <h3>可以考慮的設計</h3>
              {" "}
              <ul>
                <li>首頁放大圖輪播，營造節日氣氛</li>
              </ul>
              {" "}
              <h3>待確認事項</h3>
              {" "}
              <div className="miss" id="flower-miss">（沒有列出）</div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
