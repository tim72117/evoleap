// fs21-1k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網站的日記：雲端紀錄"
export { css, js }

export default function Fs211kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="line" data-hi="none" data-f="all">
        {" "}
        <nav>
          <button type="button" data-set="v=line">紀錄</button>
          <button type="button" data-set="v=level">等級</button>
          <button type="button" data-set="v=query">查詢</button>
          <button type="button" data-set="v=keep">保留</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=line">
          {" "}
          <div className="ttl">網站的日記</div>
          <div className="col t">
            <div className="card s" data-k="r1">
              <span className="tag ">INFO</span>
              {" "}
              <span className="mono">20:14:02</span>
              {" GET / 200・38ms"}
            </div>
            <div className="card s" data-k="r2">
              <span className="tag ">INFO</span>
              {" "}
              <span className="mono">20:14:05</span>
              {" GET /menu 200・41ms"}
            </div>
            <div className="card s" data-k="warn">
              <span className="tag y">WARN</span>
              {" "}
              <span className="mono">20:14:09</span>
              {" 圖片 cake-07.jpg 超過 2MB，載入較慢"}
            </div>
            <div className="card s bad" data-k="e1">
              <span className="tag r">ERROR</span>
              {" "}
              <span className="mono">20:14:11</span>
              {" POST /api/checkout 500・TypeError: 無法讀取 delivery.fee"}
            </div>
            <div className="card s" data-k="r3">
              <span className="tag ">INFO</span>
              {" "}
              <span className="mono">20:14:12</span>
              {" GET /about 200・35ms"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=level">
          {" "}
          <div className="ttl">紀錄等級</div>
          <div className="col t">
            <div className="card s" data-k="info">
              <span className="tag">INFO</span>
              {" 資訊：正常運作都會留下"}
            </div>
            <div className="card s" data-k="wn">
              <span className="tag y">WARNING</span>
              {" 警告：還能用，但值得注意"}
            </div>
            <div className="card s" data-k="er">
              <span className="tag r">ERROR</span>
              {" 錯誤：有東西失敗了"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=query">
          {" "}
          <div className="chips">
            <button className="chip" data-set="f=all">全部</button>
            <button className="chip" data-set="f=err">ERROR</button>
            <button className="chip" data-set="f=path">只看 /api/checkout</button>
          </div>
          <div className="code" data-k="query">
            resource.type="cloud_run_revision"
            <span data-if="f=err|path">{"\nAND severity>=ERROR"}</span>
            <span data-if="f=path">{"\nAND httpRequest.requestUrl:\"/api/checkout\""}</span>
          </div>
          <div className="col t" data-k="rows" style={{ marginTop: "8px" }}>
            <div className="card s" data-k="q1" data-if="f=all">
              <span className="tag ">INFO</span>
              {" "}
              <span className="mono">20:14:02</span>
              {" GET / 200"}
            </div>
            <div className="card s" data-k="q2" data-if="f=all">
              <span className="tag y">WARN</span>
              {" "}
              <span className="mono">20:14:09</span>
              {" 圖片超過 2MB"}
            </div>
            <div className="card s bad" data-k="q3">
              <span className="tag r">ERROR</span>
              {" "}
              <span className="mono">20:14:11</span>
              {" checkout 500：delivery.fee"}
            </div>
            <div className="card s bad" data-k="q4" data-if="f=all|err">
              <span className="tag r">ERROR</span>
              {" "}
              <span className="mono">20:14:20</span>
              {" 寄送訂單確認信失敗"}
            </div>
            <div className="card s bad" data-k="q5">
              <span className="tag r">ERROR</span>
              {" "}
              <span className="mono">20:14:31</span>
              {" checkout 500：delivery.fee"}
            </div>
            <div className="card s bad" data-k="q6">
              <span className="tag r">ERROR</span>
              {" "}
              <span className="mono">20:14:52</span>
              {" checkout 500：delivery.fee"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=keep">
          {" "}
          <div className="ttl">紀錄不會永遠留著</div>
          <div className="col t">
            <div className="card s" data-k="keep">📅 預設保留約 30 天，之後自動刪除</div>
            <div className="card s" data-k="long">要留更久要事先設定，也會多花錢</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">等級分輕重，查詢縮範圍</div>
          <div className="col t">
            <div className="card s" data-k="a">INFO 平常・WARNING 注意・ERROR 出事</div>
            <div className="card s" data-k="b">查詢：一層層加條件</div>
            <div className="card s" data-k="c">紀錄約留 30 天</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">客人的回報</div>
          <div className="sub">「昨天下午三點，加入購物車沒反應」</div>
          <div className="col t">
            <div className="card s" data-k="x">你會用哪些條件查紀錄？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>時間 14:30–15:30・等級 ≥ WARNING・網址含 /api/cart</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=r1" />
          <button data-set="hi=info" />
          <button data-set="v=level" />
          <button data-set="hi=wn" />
          <button data-set="hi=er" />
          <button data-set="v=line" />
          <button data-set="hi=warn" />
          <button data-set="hi=e1" />
          <button data-set="f=err" />
          <button data-set="v=query" />
          <button data-set="hi=query" />
          <button data-set="f=path" />
          <button data-set="hi=rows" />
          <button data-set="v=keep" />
          <button data-set="hi=keep" />
          <button data-set="hi=long" />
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
