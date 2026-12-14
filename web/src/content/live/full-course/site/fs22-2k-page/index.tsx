// fs22-2k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端帳單上的錢，花去哪了？"
export { css, js }

export default function Fs222kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="note" data-hi="none" data-d="0">
        {" "}
        <nav>
          <button type="button" data-set="v=note">通知</button>
          <button type="button" data-set="v=bill">明細</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=order">順序</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=note">
          {" "}
          <div className="ttl">帳單變貴了</div>
          <div className="col t">
            <div className="card s bad" data-k="a">
              <b>雲端帳單</b>
              <br />
              本月雲端費用 NT$2,340，比上個月多 80%。
            </div>
            <div className="card s" data-k="b">？？網站流量明明差不多啊</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bill">
          {" "}
          <div className="ttl">本月 NT$2,340</div>
          <div className="col t" data-k="legend">
            <button className="chip" data-set="d=run hi=detail" data-k="s-run" style={{ display: "flex", justifyContent: "space-between", width: "100%", borderRadius: "10px", padding: "3px 10px" }}>
              <span>Cloud Run（主機）</span>
              <span>NT$889・38%</span>
            </button>
            <button className="chip" data-set="d=sql hi=detail" data-k="s-sql" style={{ display: "flex", justifyContent: "space-between", width: "100%", borderRadius: "10px", padding: "3px 10px" }}>
              <span>Cloud SQL（資料庫）</span>
              <span>NT$702・30%</span>
            </button>
            <button className="chip" data-set="d=log hi=detail" data-k="s-log" style={{ display: "flex", justifyContent: "space-between", width: "100%", borderRadius: "10px", padding: "3px 10px" }}>
              <span>Logging（紀錄）</span>
              <span>NT$328・14%</span>
            </button>
            <button className="chip" data-set="d=net hi=detail" data-k="s-net" style={{ display: "flex", justifyContent: "space-between", width: "100%", borderRadius: "10px", padding: "3px 10px" }}>
              <span>網路流量</span>
              <span>NT$234・10%</span>
            </button>
            <button className="chip" data-set="d=disk hi=detail" data-k="s-disk" style={{ display: "flex", justifyContent: "space-between", width: "100%", borderRadius: "10px", padding: "3px 10px" }}>
              <span>磁碟（沒掛在主機上）</span>
              <span>NT$187・8%</span>
            </button>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card s y" data-k="detail" data-if="d=run">浪費 ①：設了「最少 1 台一直開著」，半夜沒人也在算錢</div>
          <div className="card s" data-k="detail" data-if="d=sql">浪費 ②：規格開太大（2 核心 8GB），CPU 只用 6%</div>
          <div className="card s" data-k="detail" data-if="d=log">浪費 ③：每個請求都寫除錯紀錄，超過免費額度</div>
          <div className="card s" data-k="detail" data-if="d=net">浪費 ④：首頁大圖沒壓縮，看一次就送一次 2MB</div>
          <div className="card s bad" data-k="detail" data-if="d=disk">浪費 ⑤：主機刪了，磁碟沒刪，什麼都沒做也在收錢</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">常見的五種浪費</div>
          <div className="col t">
            <div className="card s" data-k="a">① 一直開著　② 規格太大</div>
            <div className="card s" data-k="b">③ 紀錄太多　④ 檔案沒壓縮</div>
            <div className="card s" data-k="c">⑤ 忘了刪</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=order">
          {" "}
          <div className="ttl">省錢從哪裡開始？</div>
          <div className="col t">
            <div className="card s" data-k="big">從占比最大的服務開始看</div>
            <div className="card s" data-k="impact">改之前想清楚會不會影響客人：例如最少 0 台，第一個客人會多等一兩秒</div>
            <div className="card s ok" data-k="yours">換你想：雲端上有沒有「測試時開的、後來沒在用」的東西？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">哪個最像忘了刪的浪費？</div>
          <div className="col t">
            <div className="card s" data-k="x">看帳單明細時，看到這些項目</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>刪掉主機後留下、沒掛在任何主機上的磁碟</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=legend" />
          <button data-set="v=bill" />
          <button data-set="d=run" />
          <button data-set="hi=detail" />
          <button data-set="d=sql" />
          <button data-set="d=log" />
          <button data-set="d=net" />
          <button data-set="d=disk" />
          <button data-set="v=end" />
          <button data-set="hi=big" />
          <button data-set="v=order" />
          <button data-set="hi=impact" />
          <button data-set="hi=yours" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
