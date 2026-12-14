// fs17-5k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一個網域，好幾個門牌"
export { css, js }

export default function Fs175kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="tree" data-hi="none" data-p="0">
        {" "}
        <nav>
          <button type="button" data-set="v=tree">子網域</button>
          <button type="button" data-set="v=redir">www 轉址</button>
          <button type="button" data-set="v=mail">網域信箱</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=tree">
          {" "}
          <div className="ttl">xiaosen-bakery.com 這棟大樓</div>
          <div className="col t">
            <div className="card s" data-k="www">www → 官網</div>
            <div className="card s" data-k="shop">shop → 另一個平台的線上預訂</div>
            <div className="card s" data-k="app">app → 之後的後端服務</div>
          </div>
          <div className="muted" style={{ marginTop: "6px" }}>各自一筆 DNS 紀錄，不用另外花錢</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=redir">
          {" "}
          <div className="ttl">www 要不要加？</div>
          <div className="card s mono">www.xiaosen-bakery.com</div>
          <div className="card big" style={{ textAlign: "center", margin: "6px 0" }} data-k="r">↓ 301 轉址</div>
          <div className="card s mono">xiaosen-bakery.com（正式網址）</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mail">
          {" "}
          <div className="ttl">hello@xiaosen-bakery.com</div>
          <div className="col t">
            <div className="card s">① 客人寄出信</div>
            <div className="card s" data-k="mx">② 對方查你網域的 MX 紀錄</div>
            <div className="card s">③ 交給信箱服務，放進你的信箱</div>
          </div>
          <div className="card s" data-if="p=1" data-k="spf" style={{ marginTop: "6px" }}>SPF（一筆 TXT）：只有這個信箱服務可以用我的網域寄信</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一個網域，好幾個門牌</div>
          <div className="col t">
            <div className="card s" data-k="sub">子網域：一筆紀錄一個門牌</div>
            <div className="card s" data-k="www">www：301 轉到正式網址</div>
            <div className="card s" data-k="mail">信箱：MX ＋ SPF</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=www" />
          <button data-set="hi=shop" />
          <button data-set="v=redir" />
          <button data-set="hi=r" />
          <button data-set="v=mail" />
          <button data-set="hi=mx" />
          <button data-set="p=1" />
          <button data-set="hi=spf" />
          <button data-set="hi=mail" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
