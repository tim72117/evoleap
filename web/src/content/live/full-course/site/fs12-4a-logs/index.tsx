// fs12-4a-logs:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "排程工作"
export { css, js }

export default function Fs124aLogs() {
  return (
    <>
      {" "}
      <div className="page" data-v="jobs" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=jobs">排程</button>
          <button type="button" data-set="v=logs">紀錄</button>
        </nav>
        {" "}
        <section data-if="v=jobs">
          {" "}
          <div className="sub">雲端主控台 · shop-prod · 排程工作</div>
          <div className="ttl">daily-report</div>
          <div className="card" data-k="job">
            <table>
              <tbody>
                <tr>
                  <th>頻率</th>
                  <td className="mono">0 9 * * *</td>
                </tr>
                <tr>
                  <th>時區</th>
                  <td>Asia/Taipei</td>
                </tr>
                <tr>
                  <th>上次執行</th>
                  <td>
                    {"今天 09:00 "}
                    <span className="tag g">成功</span>
                  </td>
                </tr>
                <tr>
                  <th>下次執行</th>
                  <td>明天 09:00</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="chips" style={{ marginTop: "10px" }}>
            <button id="showlogs" className="chip" data-set="v=logs">查看紀錄</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=logs">
          {" "}
          <div className="ttl">紀錄（最近幾天）</div>
          <div data-k="logs">
            <div className="ln ">
              <i>11/09 09:00</i>
              <b>200</b>
              {" 寄出日報：昨天 37 筆訂單"}
            </div>
            <div className="ln ">
              <i>11/08 09:00</i>
              <b>200</b>
              {" 寄出日報：昨天 41 筆訂單"}
            </div>
            <div className="ln ">
              <i>11/07 09:00</i>
              <b>200</b>
              {" 寄出日報：昨天 29 筆訂單"}
            </div>
            <div className="ln bad" data-k="fail">
              <i>11/06 09:00</i>
              <b>500</b>
              {" 資料庫連線逾時 → 09:01 重試成功"}
            </div>
            <div className="ln ">
              <i>11/05 09:00</i>
              <b>200</b>
              {" 寄出日報"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=jobs" />
          <button data-set="hi=job" />
          <button data-set="hi=fail" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
