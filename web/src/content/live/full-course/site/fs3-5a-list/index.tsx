// fs3-5a-list:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳號安全清單"
export { css, js }

export default function Fs35aList() {
  return (
    <>
      {" "}
      <div className="page" data-v="l" data-hi="none" data-gh="0" data-gg="0" data-cl="0" data-ai="0">
        {" "}
        <section data-if="v=l">
          {" "}
          <div className="sub">security-checklist.md</div>
          {" "}
          <div className="col" data-k="prog">
            <div className="card it">
              <button className="box" data-set="gh=1" data-if="gh=0">☐</button>
              <button className="box" data-if="gh=1">☑</button>
              <div>
                <b>GitHub：Settings → Password and authentication</b>
                <div className="muted">放程式碼；被盜影響最大</div>
              </div>
            </div>
            <div className="card it">
              <button className="box" data-set="gg=1" data-if="gg=0">☐</button>
              <button className="box" data-if="gg=1">☑</button>
              <div>
                <b>Google：安全性 → 兩步驟驗證</b>
                <div className="muted">很多服務用它登入</div>
              </div>
            </div>
            <div className="card it">
              <button className="box" data-set="cl=1" data-if="cl=0">☐</button>
              <button className="box" data-if="cl=1">☑</button>
              <div>
                <b>雲端平台：帳號綁了信用卡</b>
                <div className="muted">另外設定預算警示</div>
              </div>
            </div>
            <div className="card it">
              <button className="box" data-set="ai=1" data-if="ai=0">☐</button>
              <button className="box" data-if="ai=1">☑</button>
              <div>
                <b>AI 助手帳號</b>
                <div className="muted">用 Google 登入，或另外開雙重驗證</div>
              </div>
            </div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "6px" }}>驗證碼、恢復碼、密碼只放密碼管理器</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="gh=1" />
          <button data-set="gg=1" />
          <button data-set="cl=1" />
          <button data-set="ai=1" />
          <button data-set="hi=prog" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
