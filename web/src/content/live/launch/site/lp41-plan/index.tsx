// lp41-plan:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "docs/payments-plan.md"
export { css, js }

export default function Lp41Plan() {
  return (
    <>
      {" "}
      <div className="doc">
        {" "}
        <span className="file mono">docs/payments-plan.md</span>
        {" "}
        <h1>小森烘焙：金流選擇與開通清單</h1>
        {" "}
        <p className="muted">條件：台灣個人工作室、客人在台灣、賣實體麵包與每月麵包訂閱、收新台幣。</p>
        {" "}
        <div className="grid2">
          {" "}
          <div className="card pick">
            <span className="tag ok">建議</span>
            <h2>台灣金流（支援定期定額）</h2>
            <ul>
              <li>收台幣、撥款到台灣帳戶</li>
              <li>信用卡定期定額可以做訂閱</li>
              <li>串電子發票服務，付款後自動開</li>
            </ul>
            <p className="muted">費率已對照官網（2026-11 查詢），開通前請再確認一次。</p>
          </div>
          {" "}
          <div className="card">
            <span className="tag">備案</span>
            <h2>海外代收代付型</h2>
            <ul>
              <li>之後若要賣電子食譜到海外再考慮</li>
              <li>手續費較高，台灣發票需另外處理</li>
            </ul>
          </div>
          {" "}
        </div>
        {" "}
        <h2 style={{ marginTop: "16px" }}>開通要準備（由你自己申請）</h2>
        {" "}
        <div className="todo">
          {" "}
          <div className="it" id="i1">
            <span className="bx" />
            身分證正反面（或公司登記文件）
          </div>
          {" "}
          <div className="it" id="i2">
            <span className="bx" />
            收款用的銀行帳戶與存摺封面
          </div>
          {" "}
          <div className="it" id="i3">
            <span className="bx" />
            網站網址、商品與價格頁、退換貨說明
          </div>
          {" "}
          <div className="it" id="i4">
            <span className="bx" />
            客服 Email 與電話
          </div>
          {" "}
          <div className="it" id="i5">
            <span className="bx" />
            確認是否要辦稅籍登記、發票怎麼開（問記帳士或國稅局）
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
