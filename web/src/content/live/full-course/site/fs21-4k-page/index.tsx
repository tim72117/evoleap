// fs21-4k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "每天早上，一封剛剛好的信"
export { css, js }

export default function Fs214kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="todo" data-hi="none" data-sk="0">
        {" "}
        <nav>
          <button type="button" data-set="v=todo">每天早上</button>
          <button type="button" data-set="v=cron">排程</button>
          <button type="button" data-set="v=bad">版本 A</button>
          <button type="button" data-set="v=good">版本 B</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=todo">
          {" "}
          <div className="ttl">每天早上要看的</div>
          <div className="col t">
            <div className="card s" data-k="a" data-if="sk=0">開主控台看錯誤</div>
            <div className="card s bad" data-k="a" data-if="sk=1">
              <s>開主控台看錯誤</s>
              {"　忙的那天跳過了"}
            </div>
            <div className="card s" data-k="b">開 GA 看昨天流量</div>
            <div className="card s" data-k="c">開後台數訂單</div>
            <div className="card s" data-k="d">翻客服信</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cron">
          {" "}
          <div className="ttl">排程任務：固定時間自動做</div>
          <div className="col t">
            <div className="card s" data-k="clock">⏰ 排程器：每天 08:00 叫醒摘要任務</div>
            <div className="card s" data-k="src">⚙ 去三個地方拿資料：📜 錯誤 6 筆・📈 訪客 1,204・🗄 訂單 37</div>
            <div className="card s" data-k="mail">✉ 整理成一封信，寄到你的信箱</div>
            <div className="card s" data-k="fmt">
              <span className="mono big">0 8 * * *</span>
              <br />
              分・時・日・月・星期；* 代表「每一個」
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bad">
          {" "}
          <div className="muted">每日營運摘要・11/09</div>
          <div className="ttl">版本 A</div>
          <div className="code" data-k="badv">{"requests: 18,442  2xx: 18,201  3xx: 112\n4xx: 98  5xx: 31  p50: 41ms  p95: 388ms\ncpu: 23%  mem: 41%  users: 1,204\nsessions: 1,630  pageviews: 6,021\norders: 37  revenue: 21,460  refunds: 1\nerrors: mail_timeout x5  upload x1\nsignups: 12  newsletter: 4  uptime: 100%\n…（還有 42 行）"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=good">
          {" "}
          <div className="muted">每日營運摘要・11/09</div>
          <div className="col t">
            <div className="card s" data-k="sum">
              <b>👍 昨天一切正常：37 筆訂單，比上週一多 6 筆。有 1 件事要你處理。</b>
            </div>
            <div className="card s" data-k="kpis">
              {"訂單 "}
              <b>37</b>
              {" ▲6　營收 "}
              <b>$21,460</b>
              {" ▲12%"}
              <br />
              {"訪客 "}
              <b>1,204</b>
              {" 持平　錯誤 "}
              <b>6</b>
              {" ▼206"}
            </div>
            <div className="card s" data-k="do">
              <b>需要你處理</b>
              <br />
              {"⚠ 確認信寄送逾時 5 次（3 位客人沒收到）→ "}
              <u>看紀錄</u>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">結論・比較・待辦</div>
          <div className="col t">
            <div className="card s" data-k="a">讀第一句就知道好不好</div>
            <div className="card s" data-k="b">數字要有比較</div>
            <div className="card s" data-k="c">只列需要你動手的事</div>
            <div className="card s ok" data-k="yours">換你想：你最想知道的 3 個數字？什麼情況要你處理？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">哪一封摘要最好用？</div>
          <div className="col t">
            <div className="card s" data-k="x">你每天只有一杯咖啡的時間看它</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>先講結論、少數數字和上週比、列出要處理的事</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="sk=1" />
          <button data-set="v=cron" />
          <button data-set="hi=clock" />
          <button data-set="hi=src" />
          <button data-set="hi=mail" />
          <button data-set="hi=fmt" />
          <button data-set="v=bad" />
          <button data-set="hi=badv" />
          <button data-set="v=good" />
          <button data-set="hi=sum" />
          <button data-set="hi=kpis" />
          <button data-set="hi=do" />
          <button data-set="v=end" />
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
