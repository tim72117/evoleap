// fs12-1k-mail:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "收件信箱的三道檢查"
export { css, js }

export default function Fs121kMail() {
  return (
    <>
      {" "}
      <div className="page" data-v="lost" data-hi="none" data-n="0" data-f="real">
        {" "}
        <nav>
          <button type="button" data-set="v=lost">找不到的信</button>
          <button type="button" data-set="v=gates">三道檢查</button>
          <button type="button" data-set="v=dns">DNS</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=lost">
          {" "}
          <div className="ttl">確認信去哪了？</div>
          {" "}
          <div className="msg me">我註冊了，可是一直沒收到確認信耶？</div>
          {" "}
          <div data-if="n=1|2">
            <div className="msg me">找到了，在垃圾郵件裡……這封信安全嗎？</div>
          </div>
          {" "}
          <div data-if="n=2">
            <div className="card" data-k="who">任何人都能在信上寫「寄件人：shop.example」，所以收件信箱要先確認是不是真的</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=gates">
          {" "}
          <div className="ttl">寄件服務 → 三道檢查 → 收件匣</div>
          {" "}
          <div className="col">
            <div className="card" data-k="spf">
              <b>SPF</b>
              {" 授權名單"}
              <div className="muted">誰可以代表這個網域寄信</div>
            </div>
            <div className="card" data-k="dkim">
              <b>DKIM</b>
              {" 封蠟簽章"}
              <div className="muted">信是你寄的、途中沒被改過</div>
            </div>
            <div className="card" data-k="dmarc">
              <b>DMARC</b>
              {" 處理規則"}
              <div className="muted">沒過的信：放行、垃圾郵件，還是退回</div>
            </div>
          </div>
          {" "}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="f=fake">看冒充的信</button>
          </div>
          {" "}
          <div data-if="f=fake">
            <div className="ln bad" data-k="spam">
              {"冒充 shop.example 的信：不在名單上、沒有封蠟 → "}
              <b>垃圾郵件</b>
            </div>
          </div>
          {" "}
          <div data-if="f=real">
            <div className="ln ok" data-k="inbox">
              {"你的信：三關都過 → "}
              <b>收件匣</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=dns">
          {" "}
          <div className="ttl">三樣都是 DNS 紀錄</div>
          {" "}
          <div className="col">
            <div className="card" data-k="get">① 寄信服務給你幾行紀錄</div>
            <div className="card" data-k="add">② 到網域商後台的 DNS 加上去</div>
            <div className="card" data-k="check">③ 驗證</div>
          </div>
          {" "}
          <div className="code" data-k="rec" style={{ marginTop: "8px" }}>{"TXT  @       v=spf1 include:… ~all\nTXT  …_domainkey   p=MIGfMA0…\nTXT  _dmarc  v=DMARC1; p=quarantine"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三句話記住</div>
          {" "}
          <div className="col">
            <div className="card" data-k="k1">
              <b>SPF</b>
              ：誰可以代寄
            </div>
            <div className="card" data-k="k2">
              <b>DKIM</b>
              ：封蠟沒被動過
            </div>
            <div className="card" data-k="k3">
              <b>DMARC</b>
              ：沒過怎麼辦
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=lost" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=who" />
          <button data-set="v=gates" />
          <button data-set="hi=spf" />
          <button data-set="hi=dkim" />
          <button data-set="hi=dmarc" />
          <button data-set="hi=inbox" />
          <button data-set="f=fake" />
          <button data-set="hi=spam" />
          <button data-set="v=dns" />
          <button data-set="hi=rec" />
          <button data-set="hi=check" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
