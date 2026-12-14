// fs1-2a-install:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "安裝說明 · AI 程式助手"
export { css, js }

export default function Fs12aInstall() {
  return (
    <>
      {" "}
      <div className="page" data-v="doc" data-hi="none" data-os="mac" data-st="in">
        {" "}
        <nav>
          <button type="button" data-set="v=doc">安裝</button>
          <button type="button" data-set="v=login">登入</button>
        </nav>
        {" "}
        <section data-if="v=doc">
          {" "}
          <div className="muted">官方說明文件 / 快速開始 / 安裝</div>
          {" "}
          <div className="ttl">安裝 Claude Code</div>
          {" "}
          <div className="sub">選你的作業系統，複製一行指令貼到終端機</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="os=mac">macOS</button>
            <button className="chip" data-set="os=win">Windows</button>
          </div>
          {" "}
          <div className="code" data-k="cmd" data-if="os=mac">$ curl -fsSL https://claude.ai/install.sh | bash</div>
          {" "}
          <div className="code" data-k="cmd" data-if="os=win">{"PS> irm https://claude.ai/install.ps1 | iex"}</div>
          {" "}
          <ol>
            <li>貼上指令、按 Enter，等它跑完</li>
            <li>輸入 claude 開始使用</li>
            <li>
              <b>第一次會打開瀏覽器請你登入</b>
            </li>
          </ol>
          {" "}
          <div className="card">安裝前先確認來源是官方網站，不要用別人轉貼的指令。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=login">
          {" "}
          <div className="ttl">登入以繼續</div>
          {" "}
          <div className="sub">終端機裡的 Claude Code 要連上你的帳號</div>
          {" "}
          <div className="card" data-k="box" data-if="st=in">
            <div>
              {"電子郵件　"}
              <span className="muted">you@example.com</span>
            </div>
            <div className="chips" style={{ margin: "8px 0 0" }}>
              <button className="chip" data-set="st=plan">用這個帳號登入</button>
            </div>
            <div className="muted">密碼、驗證碼都在這個頁面由你自己輸入</div>
          </div>
          {" "}
          <div data-if="st=plan">
            <div className="grid">
              <div className="card">
                <b>Pro</b>
                <div className="muted">個人學習、這門課夠用</div>
              </div>
              <div className="card">
                <b>Max</b>
                <div className="muted">用量更大</div>
              </div>
            </div>
            {" "}
            <div className="card" data-k="pay" style={{ marginTop: "8px" }}>
              付款資料：
              <b>由你自己填寫</b>
              ，AI 不會碰這一頁
            </div>
            {" "}
            <div className="chips" style={{ marginTop: "8px" }}>
              <button className="chip" data-set="st=ok">完成付款（你自己按）</button>
            </div>
          </div>
          {" "}
          <div className="card big" data-k="ok" data-if="st=ok">
            ✓ 登入成功
            <div className="muted">可以關掉這個分頁，回到終端機</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=doc" />
          <button data-set="hi=cmd" />
          <button data-set="os=win" />
          <button data-set="os=mac" />
          <button data-set="v=login" />
          <button data-set="hi=box" />
          <button data-set="st=plan" />
          <button data-set="hi=pay" />
          <button data-set="st=ok" />
          <button data-set="hi=ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
