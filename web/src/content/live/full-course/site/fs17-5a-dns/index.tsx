// fs17-5a-dns:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "DNS 紀錄"
export { css, js }

export default function Fs175aDns() {
  return (
    <>
      {" "}
      <div className="page" data-v="dns" data-hi="none" data-f="0" data-sv="0" data-m0="1" data-s0="1" data-sh="0" data-m1="0" data-m2="0" data-s1="0">
        {" "}
        <section data-if="v=dns">
          {" "}
          <div className="muted">◎ 網域商乙・xiaosen-bakery.com</div>
          <div className="ttl">DNS 紀錄</div>
          <div className="form" data-if="f=1">
            {"新增紀錄　類型 "}
            <span className="inp">CNAME</span>
            {"　名稱 "}
            <span className="inp">shop</span>
            {"　TTL "}
            <span className="inp">300</span>
            <br />
            {"值 "}
            <span className="inp">bakery-7ka.pages.dev</span>
          </div>
          <div className="form" data-if="f=2">
            {"新增紀錄　類型 "}
            <span className="inp">MX</span>
            {"　名稱 "}
            <span className="inp">@</span>
            {"　TTL "}
            <span className="inp">3600</span>
            <br />
            {"值 "}
            <span className="inp">10 mx1.mail.example</span>
          </div>
          <div className="form" data-if="f=3">
            {"新增紀錄　類型 "}
            <span className="inp">MX</span>
            {"　名稱 "}
            <span className="inp">@</span>
            {"　TTL "}
            <span className="inp">3600</span>
            <br />
            {"值 "}
            <span className="inp">20 mx2.mail.example</span>
          </div>
          <div className="form" data-if="f=4">
            {"新增紀錄　類型 "}
            <span className="inp">TXT</span>
            {"　名稱 "}
            <span className="inp">@</span>
            {"　TTL "}
            <span className="inp">3600</span>
            <br />
            {"值 "}
            <span className="inp">v=spf1 include:_spf.mail.example ~all</span>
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
            <div className="row old" data-if="m0=1" data-k="m0">
              <span className="ty">MX</span>
              <span className="nm">@</span>
              <span className="va">10 mx.forward.registrar-b.example</span>
              <span className="tl">3600</span>
            </div>
            <div className="row old" data-if="s0=1" data-k="s0">
              <span className="ty">TXT</span>
              <span className="nm">@</span>
              <span className="va">v=spf1 include:forward… ~all</span>
              <span className="tl">3600</span>
            </div>
            <div className="row new" data-if="sh=1" data-k="sh">
              <span className="ty">CNAME</span>
              <span className="nm">shop</span>
              <span className="va">bakery-7ka.pages.dev</span>
              <span className="tl">300</span>
            </div>
            <div className="row new" data-if="m1=1" data-k="m1">
              <span className="ty">MX</span>
              <span className="nm">@</span>
              <span className="va">10 mx1.mail.example</span>
              <span className="tl">3600</span>
            </div>
            <div className="row new" data-if="m2=1" data-k="m2">
              <span className="ty">MX</span>
              <span className="nm">@</span>
              <span className="va">20 mx2.mail.example</span>
              <span className="tl">3600</span>
            </div>
            <div className="row new" data-if="s1=1" data-k="s1">
              <span className="ty">TXT</span>
              <span className="nm">@</span>
              <span className="va">v=spf1 include:_spf.mail.example ~all</span>
              <span className="tl">3600</span>
            </div>
          </div>
          <div className="card s ok" data-if="sv=1" style={{ marginTop: "6px" }}>✓ 已儲存</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=dns" />
          <button data-set="m0=0" />
          <button data-set="s0=0" />
          <button data-set="f=1" />
          <button data-set="sh=1 f=0" />
          <button data-set="f=2" />
          <button data-set="m1=1 f=0" />
          <button data-set="f=3" />
          <button data-set="m2=1 f=0" />
          <button data-set="f=4" />
          <button data-set="s1=1 f=0" />
          <button data-set="sv=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
