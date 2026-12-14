// fs3-5a-github:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳號設定 · 安全性"
export { css, js }

export default function Fs35aGithub() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-st="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="sub">帳號設定 → 密碼與驗證</div>
          {" "}
          <div className="ttl">雙重驗證</div>
          {" "}
          <div data-if="st=0">
            <div className="card">
              目前：
              <span className="tag r">未啟用</span>
              <div className="muted">登入時除了密碼，還要輸入手機驗證 App 上的 6 位數。</div>
            </div>
            {" "}
            <div className="chips" style={{ marginTop: "8px" }}>
              <button className="chip" data-set="st=1">啟用雙重驗證</button>
            </div>
          </div>
          {" "}
          <div data-if="st=1">
            <div className="card" data-k="qr">
              <div className="qr" />
              ① 用手機的驗證 App 掃描
              <br />
              ② 輸入 App 上的 6 位數
              <div className="muted">● ● ● ● ● ●（你自己看、自己輸入）</div>
            </div>
            {" "}
            <div className="chips" style={{ marginTop: "8px" }}>
              <button className="chip" data-set="st=2">驗證</button>
            </div>
          </div>
          {" "}
          <div data-if="st=2|3">
            <span className="tag g">已啟用 ✓</span>
            <div className="card" data-k="codes" style={{ marginTop: "8px" }}>
              恢復碼：手機不見時的備用鑰匙，每組只能用一次
              <div className="code">
                ████-████
                <br />
                ████-████
              </div>
            </div>
            {" "}
            <div className="chips" style={{ marginTop: "8px" }}>
              <button className="chip" data-set="st=3" data-if="st=2">下載並存進密碼管理器</button>
              <span className="tag g" data-if="st=3">✓ 已存好</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="st=1" />
          <button data-set="hi=qr" />
          <button data-set="st=2" />
          <button data-set="hi=codes" />
          <button data-set="st=3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
