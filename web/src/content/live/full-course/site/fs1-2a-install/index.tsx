// fs1-2a-install:browser 演員顯示的示範網頁(官方說明文件的樣子:頂部列、側邊目錄、內文、程式碼區塊)。
// 狀態與 data-set / data-k 的規則不變,腳本與其他課的選取器照舊可用。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "安裝說明 · AI 程式助手"
export { css, js }

const SIDE: { group: string; items: string[] }[] = [
  { group: '開始使用', items: ['概覽', '快速開始', '安裝', '登入與帳號'] },
  { group: '日常使用', items: ['常用指令', '權限與安全', '專案記憶'] },
]

export default function Fs12aInstall() {
  return (
    <div className="page" data-v="doc" data-hi="none" data-os="mac" data-st="in">
      <header className="top">
        <div className="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor" /></svg>
          <b>AI 程式助手</b>
          <span>文件</span>
        </div>
        <nav>
          <button type="button" data-set="v=doc">安裝</button>
          <button type="button" data-set="v=login">登入</button>
        </nav>
        <div className="search" aria-hidden="true">搜尋文件<kbd>/</kbd></div>
      </header>
      <div className="shell">
        <aside className="side" aria-hidden="true">
          {SIDE.map((g) => (
            <div key={g.group}>
              <h4>{g.group}</h4>
              <ul>
                {g.items.map((it) => (
                  <li key={it} className={it === '安裝' ? 'cur' : ''}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </aside>
        <main className="doc">
          <section data-if="v=doc">
            <div className="crumb">官方說明文件 / 快速開始 / 安裝</div>
            <h1 className="ttl">安裝 Claude Code</h1>
            <p className="sub">選你的作業系統，複製一行指令貼到終端機</p>
            <div className="chips" role="tablist">
              <button className="chip" data-set="os=mac">macOS</button>
              <button className="chip" data-set="os=win">Windows</button>
            </div>
            <div className="codewrap" data-k="cmd">
              <div className="codebar"><i /><i /><i /><span>終端機</span><em>複製</em></div>
              <div className="code" data-if="os=mac">$ curl -fsSL https://claude.ai/install.sh | bash</div>
              <div className="code" data-if="os=win">{"PS> irm https://claude.ai/install.ps1 | iex"}</div>
            </div>
            <ol className="steps">
              <li>貼上指令、按 Enter，等它跑完</li>
              <li>輸入 claude 開始使用</li>
              <li><b>第一次會打開瀏覽器請你登入</b></li>
            </ol>
            <div className="note"><b>注意</b>安裝前先確認來源是官方網站，不要用別人轉貼的指令。</div>
            <div className="pager"><span>← 快速開始</span><span>登入與帳號 →</span></div>
          </section>
          <section data-if="v=login">
            <h1 className="ttl">登入以繼續</h1>
            <p className="sub">終端機裡的 Claude Code 要連上你的帳號</p>
            <div className="signin" data-k="box" data-if="st=in">
              <div className="avatar">Y</div>
              <div className="who"><b>you@example.com</b><span className="muted">個人帳號</span></div>
              <button className="chip go" data-set="st=plan">用這個帳號登入</button>
              <p className="muted">密碼、驗證碼都在這個頁面由你自己輸入</p>
            </div>
            <div data-if="st=plan">
              <div className="plans">
                <div className="plan">
                  <b>Pro</b>
                  <span className="muted">個人學習、這門課夠用</span>
                  <ul><li>日常寫程式與問答</li><li>適合一個人使用</li></ul>
                </div>
                <div className="plan alt">
                  <b>Max</b>
                  <span className="muted">用量更大</span>
                  <ul><li>長時間、大量使用</li><li>需要時再升級</li></ul>
                </div>
              </div>
              <div className="pay" data-k="pay">
                <div className="field"><span>卡號</span><i>•••• •••• •••• ••••</i></div>
                <div className="two"><div className="field"><span>到期日</span><i>MM / YY</i></div><div className="field"><span>安全碼</span><i>•••</i></div></div>
                <p>付款資料：<b>由你自己填寫</b>，AI 不會碰這一頁</p>
              </div>
              <div className="chips"><button className="chip go" data-set="st=ok">完成付款（你自己按）</button></div>
            </div>
            <div className="done" data-k="ok" data-if="st=ok">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="M7 12.5l3.3 3.3L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <div><b>登入成功</b><span className="muted">可以關掉這個分頁，回到終端機</span></div>
            </div>
          </section>
        </main>
      </div>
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
    </div>
  )
}
