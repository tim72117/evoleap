// lt-l1-3-1-card-v2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "任務卡（修改後）"
export { css }

export default function LtL131CardV2() {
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
            <section className="sec filled" id="sec-input">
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
                <li className="chg">訊息很亂也沒關係，整段貼上，不用先自己整理</li>
                {" "}
              </ul>
              {" "}
            </section>
            {" "}
            <section className="sec filled" id="sec-steps">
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
                <li className="chg">整理成需求清單：每條一句話，標出【原文】或【推測】</li>
                {" "}
                <li>分成「一定要有」和「之後再說」</li>
                {" "}
                <li className="chg">推測的、說不清楚的，寫成要問客戶的問題，不自己決定</li>
                {" "}
                <li>把「一定要有」轉成工作項目，每項附驗收條件</li>
                {" "}
              </ol>
              {" "}
            </section>
            {" "}
            <section className="sec filled" id="sec-output">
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
            <section className="sec filled" id="sec-check">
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
                <li className="chg">訊息裡每一句話，都對得到清單裡的某一條</li>
                {" "}
                <li>每個工作項目都對得到需求</li>
                {" "}
                <li className="chg">每條驗收條件都能用「是／否」回答</li>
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
