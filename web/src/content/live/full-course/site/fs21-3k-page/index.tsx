// fs21-3k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "客人瀏覽器裡的錯誤，你看得到嗎？"
export { css, js }

export default function Fs213kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="where" data-hi="none" data-c="0" data-sc="0">
        {" "}
        <nav>
          <button type="button" data-set="v=where">看不到</button>
          <button type="button" data-set="v=svc">追蹤服務</button>
          <button type="button" data-set="v=rep">報告</button>
          <button type="button" data-set="v=pii">個資</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">判斷看看</button>
        </nav>
        {" "}
        <section data-if="v=where">
          {" "}
          <div className="ttl">有一種錯誤，紀錄看不到</div>
          <div className="col t">
            <div className="card s" data-k="load">📱 客人的瀏覽器裡跑著你的網頁</div>
            <div className="card s bad" data-k="crash" data-if="c=1">按下「加入購物車」→ 當掉</div>
            <div className="card s ok" data-k="server">🖥 你的伺服器：紀錄裡一切正常</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=svc">
          {" "}
          <div className="ttl">錯誤追蹤服務</div>
          <div className="col t">
            <div className="card s" data-k="code">① 網頁裡放一小段它的程式</div>
            <div className="card s" data-k="send">② 瀏覽器一出錯，整理成報告送出</div>
            <div className="card s" data-k="note">③ 你收到通知：新問題 #128</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rep">
          {" "}
          <div className="col t">
            <div className="card s" data-k="title">
              <span className="tag r">TypeError</span>
              {" "}
              <b>Cannot read properties of undefined</b>
              <div className="muted">發生 37 次・影響 21 位使用者</div>
            </div>
            <div className="card s" data-k="stack">
              <b>出錯的位置</b>
              <br />
              <span className="mono">cart.js:88　total += item.price * item.qty</span>
            </div>
            <div className="card s" data-k="crumbs">
              <b>出錯前做了什麼</b>
              <br />
              打開 /menu → 點「草莓蛋糕」→ 點「加入購物車」← 出錯
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pii">
          {" "}
          <div className="ttl">環境與使用者</div>
          <div className="chips">
            <button className="chip" data-set="sc=1">🛡 套用個資遮蔽</button>
          </div>
          <div data-if="sc=0">
            <div className="col t">
              <div className="card s" data-k="env">
                <b>環境</b>
                {"　Safari・iPhone・v1.1.0"}
                <br />
                <span className="mono">
                  /cart?email=
                  <span className="tag y">amy@example.com</span>
                </span>
              </div>
              <div className="card s" data-k="user">
                <b>使用者</b>
                {"　ID u_4821"}
                <br />
                <span className="tag y">amy@example.com</span>
                {" "}
                <span className="tag y">IP 203.0.113.42</span>
                {" "}
                <span className="tag y">電話 0912-345-678</span>
              </div>
            </div>
          </div>
          <div data-if="sc=1">
            <div className="col t">
              <div className="card s" data-k="env">
                <b>環境</b>
                {"　Safari・iPhone・v1.1.0"}
                <br />
                <span className="mono">/cart</span>
              </div>
              <div className="card s ok" data-k="user">
                <b>使用者</b>
                {"　ID u_4821（匿名編號）"}
                <br />
                <span className="tag g">Email 已移除</span>
                {" "}
                <span className="tag g">IP 只留前面</span>
                {" "}
                <span className="tag g">表單不收</span>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">收夠修錯誤的，不多收</div>
          <div className="col t">
            <div className="card s ok" data-k="a">
              <b>要</b>
              ：錯誤、位置、步驟、環境
            </div>
            <div className="card s bad" data-k="b">
              <b>不要</b>
              ：Email、電話、表單內容、完整 IP
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">哪些要從報告裡拿掉？</div>
          <div className="col t">
            <div className="card s" data-k="x">① 出錯的檔案和行號　② 客人的姓名</div>
            <div className="card s" data-k="y">③ 瀏覽器版本　④ 結帳表單裡的地址</div>
            <div className="card s" data-k="z">⑤ 網站版本</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>拿掉 ② 和 ④。其他三項是找原因的線索</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=load" />
          <button data-set="c=1" />
          <button data-set="hi=crash" />
          <button data-set="hi=server" />
          <button data-set="hi=code" />
          <button data-set="v=svc" />
          <button data-set="hi=send" />
          <button data-set="hi=note" />
          <button data-set="v=rep" />
          <button data-set="hi=title" />
          <button data-set="hi=stack" />
          <button data-set="hi=crumbs" />
          <button data-set="v=pii" />
          <button data-set="hi=env" />
          <button data-set="hi=user" />
          <button data-set="sc=1" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
