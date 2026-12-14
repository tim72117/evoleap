// l14-shop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "買網域流程"
export { css, js }

export default function L14Shop() {
  return (
    <>
      {" "}
      <div className="notice">練習畫面，不會收任何款項，金額只是舉例。實際畫面以官網為準</div>
      {" "}
      <header className="top">
        {" "}
        <button id="home" type="button" className="brand" title="回到首頁，從頭再試一次">網域商</button>
        {" "}
        <span className="demo-tag">官網：namecheap.com</span>
        {" "}
      </header>
      {" "}
      <main>
        {" "}
        <section id="v-search" className="view">
          {" "}
          <h1>Domain Name Search</h1>
          {" "}
          <p className="lead">輸入你想要的名字，看看買不買得到。</p>
          {" "}
          <div className="search">
            {" "}
            <input id="q" type="text" defaultValue="xiaosen-bakery" autoComplete="off" aria-label="網域名稱" />
            {" "}
            <button id="go" type="button" className="btn">Search</button>
            {" "}
          </div>
          {" "}
          <div id="results" className="results" hidden>
            {" "}
            <p className="hint">
              看清楚兩件事：
              <b>結尾</b>
              是不是你要的，還有
              <b>續約價</b>
              ，不只是第一年的促銷價。
            </p>
            {" "}
            <div className="row" data-d="xiaosen-bakery.example" data-first="5" data-renew="15">
              {" "}
              <div className="r-name">
                <b>xiaosen-bakery.example</b>
                <span className="ok">可以購買</span>
              </div>
              {" "}
              <div className="r-price">
                首年 $5
                <small>之後每年續約 $15</small>
              </div>
              {" "}
              <button type="button" className="btn add">Add to Cart</button>
              {" "}
            </div>
            {" "}
            <div className="row" data-d="xiaosen-bakery.store" data-first="1" data-renew="30">
              {" "}
              <div className="r-name">
                <b>xiaosen-bakery.store</b>
                <span className="ok">可以購買</span>
              </div>
              {" "}
              <div className="r-price">
                首年 $1
                <small>之後每年續約 $30</small>
              </div>
              {" "}
              <button type="button" className="btn add">Add to Cart</button>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div id="cartbar" className="cartbar" hidden>
            {" "}
            <span id="cartText">購物車：1 項</span>
            {" "}
            <button id="tocheckout" type="button" className="btn pri">Checkout</button>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section id="v-checkout" className="view" hidden>
          {" "}
          <h1>Checkout</h1>
          {" "}
          <div className="card">
            {" "}
            <div className="line">
              <span>網域</span>
              <b id="coDomain">xiaosen-bakery.example</b>
            </div>
            {" "}
            <div className="line">
              <span>年數</span>
              {" "}
              <select id="years" aria-label="年數">
                <option value="1">1 年</option>
                <option value="2">2 年</option>
                <option value="3">3 年</option>
              </select>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <h2>兩個開關</h2>
          {" "}
          <div className="card opts" id="opts">
            {" "}
            <label className="opt">
              <input id="opt-renew" type="checkbox" defaultChecked />
              <span>
                <b>Auto-Renew（自動續約）</b>
                <small>到期前自動扣款，網域才不會被別人買走</small>
              </span>
            </label>
            {" "}
            <label className="opt">
              <input id="opt-privacy" type="checkbox" defaultChecked />
              <span>
                <b>Domain Privacy（隱私保護）</b>
                <small>把公開名冊（WHOIS）上你的聯絡資料遮起來；多半預設就開，有些結尾不支援</small>
              </span>
            </label>
            {" "}
          </div>
          {" "}
          <div className="total">
            <span>總金額</span>
            <b id="total">$5</b>
          </div>
          {" "}
          <button id="confirm" type="button" className="btn pri wide">Confirm Order</button>
          {" "}
          <p className="fine">金額以結帳頁為準。如果和你查到的價格差很多，先別付款。</p>
          {" "}
        </section>
        {" "}
        <section id="v-pay" className="view" hidden>
          {" "}
          <h1>聯絡資料與付款</h1>
          {" "}
          <div className="card paybox" id="payinfo">
            {" "}
            <p>真的網域商會在這裡請你登入或建立帳號、填聯絡資料，再選付款方式（信用卡、PayPal 或帳戶餘額）。</p>
            {" "}
            <p>這些只能你自己填，不要貼進 AI 對話，截圖給 AI 之前也要先遮起來。</p>
            {" "}
          </div>
          {" "}
          <button id="pay" type="button" className="btn pri wide">同意服務條款並按 Pay Now</button>
          {" "}
        </section>
        {" "}
        <section id="v-done" className="view" hidden>
          {" "}
          <div className="done-mark">✓</div>
          {" "}
          <h1>付款完成</h1>
          {" "}
          <p className="lead">網域已經放進你的帳號。先到信箱點驗證連結，再到 Domain List 的 Manage，看設定有沒有都開好。</p>
          {" "}
          <button id="tomanage" type="button" className="btn pri">前往 Manage</button>
          {" "}
        </section>
        {" "}
        <section id="v-manage" className="view" hidden>
          {" "}
          <h1 id="mDomain">xiaosen-bakery.example</h1>
          {" "}
          <div id="mailBanner" className="banner">ICANN 的驗證信已寄到你的信箱。請在 15 天內點信裡的連結，沒驗證網域可能會被暫停。</div>
          {" "}
          <div className="card list">
            {" "}
            <div className="item">
              <span>到期日</span>
              <b id="mExpiry">2027/12/12</b>
            </div>
            {" "}
            <div className="item">
              <span>Auto-Renew（自動續約）</span>
              <b id="mRenew" className="on">開</b>
            </div>
            {" "}
            <div className="item">
              <span>
                Domain Lock（轉移鎖定）
                <small>{"Sharing & Transfer › Transfer Out"}</small>
              </span>
              <b id="mLock" className="on">鎖住</b>
            </div>
            {" "}
            <div className="item">
              <span>Domain Privacy（隱私保護）</span>
              <span className="ctl">
                <b id="mPrivacy" className="off">關</b>
                <button id="turnPrivacy" type="button" className="btn small">開啟</button>
              </span>
            </div>
            {" "}
            <div className="item">
              <span>Email 驗證</span>
              <span className="ctl">
                <b id="mMail" className="off">未驗證</b>
                <button id="verify" type="button" className="btn small">我已點信裡的連結</button>
              </span>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
