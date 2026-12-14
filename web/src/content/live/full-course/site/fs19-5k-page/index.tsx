// fs19-5k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "幫 Cloud Run 換上自己的門牌"
export { css, js }

export default function Fs195kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="result" data-hi="none" data-o="0">
        {" "}
        <nav>
          <button type="button" data-set="v=result">成果</button>
          <button type="button" data-set="v=flow">怎麼接上</button>
          <button type="button" data-set="v=own">證明</button>
          <button type="button" data-set="v=cert">憑證</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=result">
          {" "}
          <div className="ttl">做完的樣子</div>
          <div className="card s mono" data-k="new">🔒 app.xiaosen-bakery.com</div>
          <div className="card s" style={{ marginTop: "6px" }}>小森烘焙・後端在 Cloud Run，能下訂單</div>
          <div className="card s mono muted" data-if="o=1" data-k="old" style={{ marginTop: "6px" }}>原本：bakery-5qx3k2-de.a.run.app</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">客人怎麼走到你的服務</div>
          <div className="col t">
            <div className="card s" data-k="u">🙂 打 app.xiaosen-bakery.com</div>
            <div className="card s" data-k="dns">DNS：app 是別名 → ghs.googlehosted.com</div>
            <div className="card s" data-k="door">Google 的大門：查對應表</div>
            <div className="card s" data-k="svc">→ Cloud Run 的 bakery 服務</div>
          </div>
          <div className="muted" style={{ marginTop: "6px" }}>表上的一行，叫網域對應</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=own">
          {" "}
          <div className="ttl">先證明網域是你的</div>
          <div className="col t">
            <div className="card " data-k="txt">在 DNS 加一筆它給的 TXT 紀錄</div>
            <div className="card s" data-k="why">能改 DNS 的人，就是網域的主人</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cert">
          {" "}
          <div className="ttl">憑證三個狀態</div>
          <div className="col t">
            <div className="card s" data-k="s1">① 等待 DNS</div>
            <div className="card s" data-k="s2">② 憑證簽發中</div>
            <div className="card s" data-k="s3">③ 就緒 🔒</div>
          </div>
          <div className="muted" style={{ marginTop: "6px" }}>通常 15 分鐘到一小時</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">網域對應</div>
          <div className="col t">
            <div className="card " data-k="a">DNS 帶到大門 → 對應表轉給服務</div>
            <div className="card " data-k="b">先驗證網域</div>
            <div className="card " data-k="c">DNS 生效後才有憑證</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=new" />
          <button data-set="o=1" />
          <button data-set="hi=old" />
          <button data-set="hi=u" />
          <button data-set="v=flow" />
          <button data-set="hi=door" />
          <button data-set="hi=txt" />
          <button data-set="v=own" />
          <button data-set="hi=why" />
          <button data-set="hi=s3" />
          <button data-set="v=cert" />
          <button data-set="hi=s2" />
          <button data-set="hi=a" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
