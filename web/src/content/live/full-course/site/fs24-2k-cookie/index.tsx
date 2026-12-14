// fs24-2k-cookie:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同意之前，什麼不能送"
export { css, js }

export default function Fs242kCookie() {
  return (
    <>
      {" "}
      <div className="page" data-v="kinds" data-hi="none" data-c="0" data-r="0">
        {" "}
        <nav>
          <button type="button" data-set="v=kinds">Cookie 種類</button>
          <button type="button" data-set="v=before">同意之前</button>
          <button type="button" data-set="v=banner">同意橫幅</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=kinds">
          {" "}
          <div className="sub">客人打開網站的那一刻</div>
          {" "}
          <div className="col">
            <div className="card" data-k="need">
              <span className="tag g">必要</span>
              {" 登入狀態、購物車"}
              <br />
              <span className="muted">沒有它，基本功能就不能用</span>
            </div>
            {" "}
            <div className="card" data-k="opt">
              <span className="tag y">非必要</span>
              {" 流量分析、廣告追蹤"}
              <br />
              <span className="muted">沒有也能用，而且會把資料送給別人</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=before">
          {" "}
          <div className="row" data-k="ok">
            <span>網頁 → 登入、購物車</span>
            <span className="tag g">照常運作</span>
          </div>
          {" "}
          <div className="row" data-k="no">
            <span>網頁 → 流量分析、廣告追蹤</span>
            <span>
              <span className="tag r" data-if="c=0">送不出去</span>
              <span className="tag g" data-if="c=1">同意後送出</span>
            </span>
          </div>
          {" "}
          <div className="card mt" data-k="trap">常見的錯：網頁一打開就先載入分析程式，按拒絕後才「關掉」，資料早就送出去了</div>
          {" "}
          <div className="card mt" data-k="later" data-if="c=1">之後可隨時在頁尾「Cookie 設定」重新選</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=banner">
          {" "}
          <div className="card">
            <b>小森烘焙</b>
            <br />
            <span className="muted">手作麵包與蛋糕，線上預約、到店取貨</span>
          </div>
          {" "}
          <div className="row mt" data-k="status">
            <span>送出的資料 · 分析（GA4）</span>
            <span>
              <span className="tag y" data-if="r=0">等待同意</span>
              <span className="tag g" data-if="r=1">0 個請求</span>
            </span>
          </div>
          {" "}
          <div className="card mt" data-k="banner" data-if="r=0">
            <b>🍪 我們使用 Cookie</b>
            <br />
            必要的讓登入與購物車能運作；分析用的幫助改善網站，要你同意才會使用
            <br />
            {" "}
            <div className="chips mt">
              <button className="btn" data-set="r=1">全部拒絕</button>
              <button className="btn ghost">設定</button>
              <button className="btn">全部接受</button>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">必要的說明，非必要的先問</div>
          {" "}
          <div className="col">
            <div className="card">同意前不載入、不送出</div>
            <div className="card">拒絕和接受一樣好按</div>
            <div className="card">隨時可以改</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=need" />
          <button data-set="hi=opt" />
          <button data-set="v=before" />
          <button data-set="hi=ok" />
          <button data-set="hi=no" />
          <button data-set="hi=trap" />
          <button data-set="v=banner" />
          <button data-set="hi=status" />
          <button data-set="hi=banner" />
          <button data-set="r=1" />
          <button data-set="c=1" />
          <button data-set="hi=later" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
