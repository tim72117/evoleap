// lt-l1-3-1-card:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "任務卡"
export { css, js }

export default function LtL131Card() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <div className="card" id="card">
          {" "}
          <div className="card-head">
            <span className="pin" />
            <h1>
              任務卡：客戶訊息 → 需求清單 → 工作項目
              <small>每接到一個新需求，照這張卡走一次</small>
            </h1>
          </div>
          {" "}
          <div className="flow">
            <b>客戶訊息</b>
            <i>→</i>
            <b>需求清單</b>
            <i>→</i>
            <b>工作項目</b>
          </div>
          {" "}
          <div className="grid">
            {" "}
            <section className="sec" id="sec-input">
              {" "}
              <h2>
                <span className="ico">入</span>
                輸入
              </h2>
              {" "}
              <div className="blank">？</div>
              {" "}
              <ul className="body">
                {" "}
                <li>客戶傳來的需求訊息（貼上前把姓名、電話換成代稱）</li>
                {" "}
                <li>有會議筆記就一起帶上</li>
                {" "}
              </ul>
              {" "}
            </section>
            {" "}
            <section className="sec" id="sec-steps">
              {" "}
              <h2>
                <span className="ico">步</span>
                步驟
              </h2>
              {" "}
              <div className="blank">？</div>
              {" "}
              <ol className="body">
                {" "}
                <li>整理成需求清單，標出原文和推測</li>
                {" "}
                <li>分成「一定要有」和「之後再說」</li>
                {" "}
                <li>列出要問客戶的問題</li>
                {" "}
                <li>把「一定要有」轉成工作項目，每項附驗收條件</li>
                {" "}
              </ol>
              {" "}
            </section>
            {" "}
            <section className="sec" id="sec-output">
              {" "}
              <h2>
                <span className="ico">出</span>
                輸出
              </h2>
              {" "}
              <div className="blank">？</div>
              {" "}
              <ul className="body">
                {" "}
                <li>需求清單（有原文／推測標註）</li>
                {" "}
                <li>工作項目清單（每項有驗收條件）</li>
                {" "}
                <li>待確認問題</li>
                {" "}
              </ul>
              {" "}
            </section>
            {" "}
            <section className="sec" id="sec-check">
              {" "}
              <h2>
                <span className="ico">檢</span>
                檢查點
              </h2>
              {" "}
              <div className="blank">？</div>
              {" "}
              <ul className="body">
                {" "}
                <li>清單看起來完整</li>
                {" "}
                <li>每個工作項目都對得到需求</li>
                {" "}
              </ul>
              {" "}
            </section>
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
