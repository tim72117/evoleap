// fs21-3a-errors:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "錯誤追蹤服務"
export { css, js }

export default function Fs213aErrors() {
  return (
    <>
      {" "}
      <div className="page" data-v="signup" data-hi="none" data-st="1" data-n="0" data-cp="0">
        {" "}
        <nav>
          <button type="button" data-set="v=signup">開始使用</button>
          <button type="button" data-set="v=issues">問題</button>
        </nav>
        {" "}
        <section data-if="v=signup">
          {" "}
          <div data-if="st=1">
            <div className="ttl">建立免費帳號</div>
            <div className="sub">每月 5,000 筆錯誤以內免費</div>
            <button className="btn" data-k="google">用 Google 帳號繼續</button>
            <div className="muted" style={{ marginTop: "8px" }}>密碼只輸入在你自己的瀏覽器，不給 AI</div>
          </div>
          <div data-if="st=2">
            <div className="ttl">建立專案</div>
            <div className="sub">你的網站用什麼做的？</div>
            <div className="chips">
              <span className="chip" data-k="plat">🌐 瀏覽器 JavaScript</span>
              <span className="chip">React</span>
              <span className="chip">Node.js</span>
            </div>
            <div className="card s">
              專案名稱：
              <span className="mono" data-if="n=1">shop-web</span>
              <span className="muted" data-if="n=0">例如 my-site</span>
            </div>
            <div style={{ marginTop: "8px" }}>
              <span className="btn">建立專案</span>
            </div>
          </div>
          <div data-if="st=3">
            <div className="ttl">✓ 專案 shop-web 建好了</div>
            <div className="sub">DSN 是錯誤報告的「收件地址」，不是密碼</div>
            <div className="code" data-k="dsn">https://abc123@o42.ingest.errors.example.io/77</div>
            <div style={{ marginTop: "8px" }}>
              <span className="btn">複製 DSN</span>
              {" "}
              <span className="tag g" data-if="cp=1">已複製</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=issues">
          {" "}
          <div className="ttl">shop-web／問題</div>
          <div className="col t">
            <div className="card s" data-k="new">
              <b>串接測試：這是一個故意的錯誤</b>
              {"　"}
              <span className="tag g">新的</span>
              <div className="muted">剛剛・1 次・staging・v1.1.1</div>
            </div>
            <div className="card s" data-k="det">
              <b>使用者</b>
              <br />
              ID　u_test_01
              <br />
              {"Email　"}
              <span className="tag g">[已移除]</span>
              <br />
              {"IP　"}
              <span className="tag g">203.0.113.0</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=signup" />
          <button data-set="st=2" />
          <button data-set="hi=plat" />
          <button data-set="n=1" />
          <button data-set="st=3" />
          <button data-set="hi=dsn" />
          <button data-set="cp=1" />
          <button data-set="v=issues" />
          <button data-set="hi=det" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
