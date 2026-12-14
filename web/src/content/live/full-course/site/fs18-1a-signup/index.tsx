// fs18-1a-signup:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端主控台"
export { css, js }

export default function Fs181aSignup() {
  return (
    <>
      {" "}
      <div className="page" data-v="home" data-hi="none" data-a="0">
        {" "}
        <nav>
          <button type="button" data-set="v=home">首頁</button>
          <button type="button" data-set="v=s1">1 帳戶</button>
          <button type="button" data-set="v=s2">2 付款</button>
          <button type="button" data-set="v=ok">完成</button>
        </nav>
        {" "}
        <section data-if="v=home">
          {" "}
          <div className="muted">☁ 雲端主控台</div>
          <div className="ttl">歡迎使用 Google Cloud</div>
          <div className="card s">已用 you@gmail.com 登入。開始之前，需要建立帳單帳戶。</div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="btn" data-set="v=s1">開始免費試用</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=s1">
          {" "}
          <div className="muted">第 1 步，共 2 步</div>
          <div className="ttl">帳戶資訊</div>
          <div className="card s">國家／地區　台灣</div>
          <div className="card s" data-k="agree" style={{ marginTop: "6px" }}>
            <span data-if="a=0">☐</span>
            <b data-if="a=1">☑</b>
            {" 我已閱讀並同意服務條款"}
            <div className="muted">你自己勾</div>
          </div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="btn" data-set="v=s2">繼續</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=s2">
          {" "}
          <div className="muted">第 2 步，共 2 步</div>
          <div className="ttl">付款資訊</div>
          <div className="card s">帳戶類型：個人</div>
          <div className="card s" data-k="you" style={{ marginTop: "6px" }}>
            <b>由你自己填寫</b>
            <div className="mono muted">
              信用卡號 ▢▢▢▢ ▢▢▢▢ ▢▢▢▢ ▢▢▢▢
              <br />
              到期 ▢▢/▢▢　安全碼 ▢▢▢
            </div>
          </div>
          <div className="muted" style={{ marginTop: "6px" }}>試用期間不會自動扣款，升級付費要另外確認</div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="btn" data-set="v=ok">開始免費試用</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ok">
          {" "}
          <div className="card big ok" data-k="ok">✓ 試用已開始</div>
          <div className="card s" style={{ marginTop: "8px" }}>
            帳單帳戶：我的帳單帳戶
            <div className="mono muted">0X1A2B-3C4D5E-6F7A8B</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=home" />
          <button data-set="v=s1" />
          <button data-set="a=1" />
          <button data-set="hi=agree" />
          <button data-set="v=s2" />
          <button data-set="hi=you" />
          <button data-set="v=ok" />
          <button data-set="hi=ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
