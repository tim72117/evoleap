// lt-l1-3-2-template-v2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "我的提問範本"
export { css }

export default function LtL132TemplateV2() {
  return (
    <>
      {" "}
      <div className="page" id="page">
        {" "}
        <h1>「需求 → 工作項目」提問範本</h1>
        {" "}
        <div className="meta">我的文件 · 第 1 版 · 加上檢查</div>
        {" "}
        <div className="tpl">
          {" "}
          <p>
            {"我在整理 "}
            <span className="slot" id="s-project">【專案名稱】</span>
            {" 的需求。以下是客戶的訊息："}
          </p>
          {" "}
          <p>
            <span className="slot" id="s-msg">【貼上客戶訊息（姓名、電話先換成代稱）】</span>
          </p>
          {" "}
          <p>請幫我：</p>
          {" "}
          <ol>
            {" "}
            <li>整理成需求清單，分成「一定要有」和「之後再說」</li>
            {" "}
            <li>把「一定要有」的需求轉成工作項目，每項附上做完怎麼檢查的驗收條件</li>
            {" "}
            <li>列出要向客戶確認的問題</li>
            {" "}
          </ol>
          {" "}
          <p>
            其他限制：
            <span className="slot">【其他限制（沒有就刪掉）】</span>
          </p>
          {" "}
          <div className="checks" id="checks">
            {" "}
            <h2>
              交出去之前，每次都要做的檢查
              <span className="new-badge">新加</span>
            </h2>
            {" "}
            <ul>
              {" "}
              <li>每條需求標出【原文】或【推測】</li>
              {" "}
              <li>每個工作項目都要對得到某一條需求；對不到的放進待確認</li>
              {" "}
              <li>最後列出要向客戶確認的事</li>
              {" "}
            </ul>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="legend">
          <span className="l-slot">每次要換的地方</span>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
