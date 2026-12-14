// fs11-3k-hook:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "webhook、簽章與重送"
export { css, js }

export default function Fs113kHook() {
  return (
    <>
      {" "}
      <div className="page" data-v="ask" data-hi="none" data-a="0" data-h="0" data-s="0" data-r="0" data-d="0">
        {" "}
        <nav>
          <button type="button" data-set="v=ask">誰先知道</button>
          <button type="button" data-set="v=hook">webhook</button>
          <button type="button" data-set="v=sign">簽章</button>
          <button type="button" data-set="v=retry">重送</button>
          <button type="button" data-set="v=twice">收到兩次</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=ask">
          {" "}
          <div className="ttl">小安取消訂閱，網站怎麼知道？</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="pay">
              <b>金流服務</b>
              <span>扣款、取消</span>
            </div>
            <div className="card node" data-k="server">
              <b>你的伺服器</b>
              <span>/api/webhook</span>
            </div>
            <div className="card node" data-k="db">
              <b>會員資料</b>
              <span>小安</span>
            </div>
          </div>
          {" "}
          <div data-if="a=1|2|3|4">
            <div className="ln " data-k="a1">
              <i>伺服器 → 金流</i>
              小安有變化嗎？
            </div>
          </div>
          <div data-if="a=2|3|4">
            <div className="ln " data-k="a2">
              <i>金流 → 伺服器</i>
              沒有
            </div>
          </div>
          <div data-if="a=3|4">
            <div className="ln " data-k="a3">
              <i>伺服器 → 金流</i>
              那現在呢？
            </div>
          </div>
          <div data-if="a=4">
            <div className="ln " data-k="a4">
              <i>金流 → 伺服器</i>
              沒有
            </div>
          </div>
          {" "}
          <div data-if="a=4">
            <div className="card" data-k="poll">問太勤浪費，問太少又慢</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hook">
          {" "}
          <div className="ttl">反過來：事情一發生就通知你</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="pay">
              <b>金流服務</b>
              <span>扣款、取消</span>
            </div>
            <div className="card node" data-k="server">
              <b>你的伺服器</b>
              <span>/api/webhook</span>
            </div>
            <div className="card node" data-k="db">
              <b>會員資料</b>
              <span>小安</span>
            </div>
          </div>
          {" "}
          <div data-if="h=1|2|3">
            <div className="ln " data-k="h1">
              <i>金流 → 伺服器</i>
              <span className="mono">subscription.canceled</span>
              （小安取消訂閱）
            </div>
          </div>
          <div data-if="h=2|3">
            <div className="ln ok" data-k="h2">
              <i>伺服器 → 資料庫</i>
              小安 → 一般會員
            </div>
          </div>
          <div data-if="h=3">
            <div className="ln ok" data-k="h3">
              <i>伺服器 → 金流</i>
              200 收到了
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sign">
          {" "}
          <div className="ttl">誰都能送假通知</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="fake">
              <b>冒充者</b>
              <span>知道你的網址</span>
            </div>
            <div className="card node" data-k="server">
              <b>你的伺服器</b>
              <span>先驗簽章</span>
            </div>
          </div>
          {" "}
          <div data-if="s=1|2|3">
            <div className="ln bad" data-k="s1">
              <i>冒充者 → 伺服器</i>
              <span className="mono">subscription.created</span>
              （假的）
            </div>
          </div>
          <div data-if="s=2|3">
            <div className="ln " data-k="s2">
              <i>伺服器</i>
              簽章對不上，什麼都不改
            </div>
          </div>
          <div data-if="s=3">
            <div className="ln bad" data-k="s3">
              <i>伺服器 → 冒充者</i>
              400 簽章驗證失敗
            </div>
          </div>
          {" "}
          <div className="card" data-k="sig">簽章：用只有你和金流服務知道的密鑰算出來的一串碼</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=retry">
          {" "}
          <div className="ttl">伺服器剛好在重新部署</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="pay">
              <b>金流服務</b>
              <span>沒收到 200 就再送</span>
            </div>
            <div className="card node" data-k="server">
              <b>你的伺服器</b>
              <span>重新部署中</span>
            </div>
          </div>
          {" "}
          <div data-if="r=1|2|3">
            <div className="ln bad" data-k="r1">
              <i>第 1 次</i>
              <span className="mono">invoice.payment_failed</span>
              ：沒有回應
            </div>
          </div>
          <div data-if="r=2|3">
            <div className="ln " data-k="r2">
              <i>5 分鐘後</i>
              再送一次
            </div>
          </div>
          <div data-if="r=3">
            <div className="ln ok" data-k="r3">
              <i>伺服器 → 金流</i>
              200，成功
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=twice">
          {" "}
          <div className="ttl">同一封通知來兩次</div>
          {" "}
          <div data-if="d=1|2|3">
            <div className="ln ok" data-k="d1">
              <i>第 1 次</i>
              <span className="mono">evt_77</span>
              {" 取消訂閱：處理"}
            </div>
          </div>
          <div data-if="d=2|3">
            <div className="ln " data-k="d2">
              <i>第 2 次</i>
              <span className="mono">evt_77</span>
              {" 又來一次"}
            </div>
          </div>
          <div data-if="d=3">
            <div className="ln ok" data-k="d3">
              <i>伺服器</i>
              evt_77 處理過了，略過，一樣回 200
            </div>
          </div>
          {" "}
          <div data-if="d=3">
            <div className="card big" data-k="three">驗簽章 → 回 200 → 記住事件編號</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">好的 webhook 這樣做</div>
          {" "}
          <div className="col">
            <div className="card" data-k="s1">① 先驗簽章，確認是真的</div>
            <div className="card" data-k="s2">② 記下事件，馬上回 200</div>
            <div className="card" data-k="s3">③ 同一個事件編號只處理一次</div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>慢的事（例如寄信）回完 200 之後再做</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=ask" />
          <button data-set="a=1" />
          <button data-set="a=2" />
          <button data-set="a=3" />
          <button data-set="a=4" />
          <button data-set="hi=poll" />
          <button data-set="v=hook" />
          <button data-set="h=1" />
          <button data-set="hi=pay" />
          <button data-set="h=2" />
          <button data-set="hi=db" />
          <button data-set="h=3" />
          <button data-set="hi=h3" />
          <button data-set="v=sign" />
          <button data-set="hi=fake" />
          <button data-set="s=1" />
          <button data-set="hi=sig" />
          <button data-set="s=2" />
          <button data-set="s=3" />
          <button data-set="hi=server" />
          <button data-set="v=retry" />
          <button data-set="r=1" />
          <button data-set="r=2" />
          <button data-set="r=3" />
          <button data-set="hi=r3" />
          <button data-set="v=twice" />
          <button data-set="d=1" />
          <button data-set="d=2" />
          <button data-set="d=3" />
          <button data-set="hi=d3" />
          <button data-set="hi=three" />
          <button data-set="v=end" />
          <button data-set="hi=s2" />
          <button data-set="hi=s3" />
          <button data-set="hi=s1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
