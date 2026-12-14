// fs11-4a-rule:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "發票規定"
export { css, js }

export default function Fs114aRule() {
  return (
    <>
      {" "}
      <div className="page" data-v="note" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=note">
          {" "}
          <div className="sub">bakery / 發票規定.md</div>
          {" "}
          <div className="ttl">記帳士怎麼說</div>
          <div data-if="n=0">
            <div className="muted">（還沒問）</div>
          </div>
          <div data-if="n=1">
            <div className="col">
              <div className="card" data-k="paid">付款後要開電子發票</div>
              <div className="card" data-k="full">
                全額退款：
                <b>作廢</b>
              </div>
              <div className="card" data-k="part">
                部分退款：開
                <b>折讓</b>
              </div>
            </div>
          </div>
          <div className="muted" style={{ marginTop: "8px" }}>這只是舉例，每個人的情況不一樣，要問你自己的記帳士。</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=note" />
          <button data-set="n=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
