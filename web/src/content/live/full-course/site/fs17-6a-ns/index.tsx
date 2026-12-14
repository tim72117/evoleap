// fs17-6a-ns:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "nameserver 設定"
export { css, js }

export default function Fs176aNs() {
  return (
    <>
      {" "}
      <div className="page" data-v="ns" data-hi="none" data-c="0" data-f="0" data-sv="0">
        {" "}
        <section data-if="v=ns">
          {" "}
          <div className="muted">◎ 網域商乙・xiaosen-bakery.com</div>
          <div className="ttl">nameserver 設定</div>
          {" "}
          <div className="col t">
            <div className="card s" data-if="c=0">
              <b>◉ 使用網域商乙的 DNS（預設）</b>
              <div className="muted">ns1、ns2.registrar-b.example</div>
            </div>
            {" "}
            <div className="card s" data-k="custom">
              <span data-if="c=0">○</span>
              <span data-if="c=1">◉</span>
              {" "}
              <b>使用自訂的 nameserver</b>
            </div>
            {" "}
            <div className="form" data-if="c=1">
              {"nameserver 1 "}
              <span className="inp" data-if="f=1">ada.ns.cloudflare.com</span>
              <br />
              {"nameserver 2 "}
              <span className="inp" data-if="f=1">bob.ns.cloudflare.com</span>
            </div>
            {" "}
            <div className="card s bad" data-k="note">改了之後，這裡的 DNS 紀錄就不再生效。生效可能要 24–48 小時。</div>
            {" "}
            <div className="card s ok" data-if="sv=1">✓ 已送出變更</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=ns" />
          <button data-set="c=1" />
          <button data-set="hi=custom" />
          <button data-set="f=1" />
          <button data-set="hi=note" />
          <button data-set="sv=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
