// fs4-1k-sort:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "需求分三堆"
export { css, js }

export default function Fs41kSort() {
  return (
    <>
      {" "}
      <div className="page" data-v="one" data-hi="none" data-n="0" data-k1="0" data-k2="0" data-k3="0" data-k4="0" data-k5="0" data-k6="0" data-k7="0">
        {" "}
        <nav>
          <button type="button" data-set="v=one">一句話</button>
          <button type="button" data-set="v=sort">分三堆</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=one">
          {" "}
          <div className="ttl">一句話的需求</div>
          {" "}
          <div className="msg me">幫我做一個點餐網站</div>
          {" "}
          <div className="msg" data-if="n=1|2|3" data-k="much">沒問題！我幫你做了：會員註冊與登入、集點與優惠券、外送與即時追蹤、線上刷卡、中英日三種語言、後台報表……</div>
          {" "}
          <div className="card" data-if="n=2|3" data-k="boss">👩‍🍳 店長：我只是想讓客人先預訂明天的麵包，到店再付錢……</div>
          {" "}
          <div className="card" data-if="n=3" style={{ marginTop: "8px" }} data-k="money">👩‍🍳 店長：而且我一個月最多只想花三百塊。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sort">
          {" "}
          <div className="muted">想法：點一張，放到它該去的地方</div>
          {" "}
          <div className="chips pool">
            <button className="chip" data-set="k1=1" data-if="k1=0">客人在手機上點餐</button>
            <button className="chip" data-set="k2=1" data-if="k2=0">店家看到今天的訂單</button>
            <button className="chip" data-set="k3=1" data-if="k3=0">每月花費 300 元內</button>
            <button className="chip" data-set="k4=1" data-if="k4=0">會員集點</button>
            <button className="chip" data-set="k5=1" data-if="k5=0">兩週內要上線</button>
            <button className="chip" data-set="k6=1" data-if="k6=0">外送</button>
            <button className="chip" data-set="k7=1" data-if="k7=0">選取貨時間</button>
          </div>
          {" "}
          <div className="cols" data-k="cols">
            {" "}
            <div className="card">
              <b>✅ 功能需求</b>
              <div className="muted">要能做什麼</div>
              <div className="item" data-if="k1=1">客人在手機上點餐</div>
              <div className="item" data-if="k2=1">店家看到今天的訂單</div>
              <div className="item" data-if="k7=1">選取貨時間</div>
            </div>
            {" "}
            <div className="card">
              <b>📏 限制</b>
              <div className="muted">錢、時間、裝置</div>
              <div className="item" data-if="k3=1">每月花費 300 元內</div>
              <div className="item" data-if="k5=1">兩週內要上線</div>
            </div>
            {" "}
            <div className="card" data-k="no">
              <b>🚫 這一版不做</b>
              <div className="muted">先寫下來</div>
              <div className="item" data-if="k4=1">會員集點</div>
              <div className="item" data-if="k6=1">外送</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">你沒說的，AI 就只能猜</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">✅ 功能需求：要做的</div>
            {" "}
            <div className="card" data-k="limit">
              📏 限制：不能超過的
              <div className="muted">例如「手機寬度 390 也看得清楚」</div>
            </div>
            {" "}
            <div className="card">🚫 這一版不做：也寫下來</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=one" />
          <button data-set="n=1" />
          <button data-set="hi=much" />
          <button data-set="n=2" />
          <button data-set="hi=boss" />
          <button data-set="n=3" />
          <button data-set="hi=money" />
          <button data-set="v=sort" />
          <button data-set="k1=1" />
          <button data-set="k2=1" />
          <button data-set="k7=1" />
          <button data-set="k3=1" />
          <button data-set="k5=1" />
          <button data-set="k4=1" />
          <button data-set="k6=1" />
          <button data-set="hi=no" />
          <button data-set="hi=cols" />
          <button data-set="v=end" />
          <button data-set="hi=none" />
          <button data-set="hi=limit" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
