// fs19-5a-settings:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "驗證與 DNS"
export { css, js }

export default function Fs195aSettings() {
  return (
    <>
      {" "}
      <div className="page" data-v="verify" data-hi="none" data-cp="0" data-ok="0" data-f="0" data-t="0" data-c="0" data-sv="0">
        {" "}
        <nav>
          <button type="button" data-set="v=verify">驗證網域</button>
          <button type="button" data-set="v=dns">DNS</button>
        </nav>
        {" "}
        <section data-if="v=verify">
          {" "}
          <div className="muted">verify.example-cloud.com・網站擁有權驗證</div>
          <div className="ttl">驗證 xiaosen-bakery.com</div>
          <div className="sub">在 DNS 加入下面這筆 TXT，再回來按驗證</div>
          {" "}
          <div className="card s mono" data-k="val">
            TXT　@
            <br />
            google-site-verification=Qk7rB2xW9pLmN4vT1sY6
          </div>
          <div className="muted" data-if="cp=1">✓ 已複製到剪貼簿</div>
          {" "}
          <div className="card s ok" data-if="ok=1" data-k="ok" style={{ marginTop: "6px" }}>✓ 已驗證擁有權。請不要刪掉這筆 TXT</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=dns">
          {" "}
          <div className="muted">DNS 代管（Cloudflare）・xiaosen-bakery.com</div>
          <div className="ttl">DNS 紀錄</div>
          <div className="form" data-if="f=1">
            {"新增紀錄　類型 "}
            <span className="inp">TXT</span>
            {"　名稱 "}
            <span className="inp">@</span>
            {"　TTL "}
            <span className="inp">300</span>
            <br />
            {"值 "}
            <span className="inp">google-site-verification=Qk7r…</span>
          </div>
          <div className="form" data-if="f=2">
            {"新增紀錄　類型 "}
            <span className="inp">CNAME</span>
            {"　名稱 "}
            <span className="inp">app</span>
            {"　TTL "}
            <span className="inp">300</span>
            <br />
            {"值 "}
            <span className="inp">ghs.googlehosted.com</span>
          </div>
          <div className="col t">
            <div className="row " data-k="a">
              <span className="ty">A</span>
              <span className="nm">@</span>
              <span className="va">185.199.108.153 等 4 筆</span>
              <span className="tl">300</span>
            </div>
            <div className="row " data-k="www">
              <span className="ty">CNAME</span>
              <span className="nm">www</span>
              <span className="va">xiaosen-dev.github.io</span>
              <span className="tl">300</span>
            </div>
            <div className="row " data-k="mx">
              <span className="ty">MX</span>
              <span className="nm">@</span>
              <span className="va">mx1・mx2.mail.example</span>
              <span className="tl">3600</span>
            </div>
            <div className="row " data-k="txt">
              <span className="ty">TXT</span>
              <span className="nm">@</span>
              <span className="va">v=spf1…、mail-verify…</span>
              <span className="tl">3600</span>
            </div>
            <div className="row new" data-if="t=1" data-k="t">
              <span className="ty">TXT</span>
              <span className="nm">@</span>
              <span className="va">google-site-verification=Qk7r…</span>
              <span className="tl">300</span>
            </div>
            <div className="row new" data-if="c=1" data-k="c">
              <span className="ty">CNAME</span>
              <span className="nm">app</span>
              <span className="va">ghs.googlehosted.com</span>
              <span className="tl">300</span>
            </div>
          </div>
          <div className="card s ok" data-if="sv=1" style={{ marginTop: "6px" }}>✓ 已儲存</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=verify" />
          <button data-set="cp=1" />
          <button data-set="v=dns" />
          <button data-set="f=1" />
          <button data-set="t=1 f=0" />
          <button data-set="sv=1" />
          <button data-set="ok=1" />
          <button data-set="hi=ok" />
          <button data-set="f=2" />
          <button data-set="c=1 f=0" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
