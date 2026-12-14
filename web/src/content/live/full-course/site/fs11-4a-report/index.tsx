// fs11-4a-report:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "10 月對帳報表"
export { css, js }

export default function Fs114aReport() {
  return (
    <>
      {" "}
      <div className="page" data-v="rep" data-hi="none" data-d="none">
        {" "}
        <section data-if="v=rep">
          {" "}
          <div className="ttl">10 月對帳報表</div>
          {" "}
          <div className="grid three">
            <div className="card">
              <div className="muted">網站訂單</div>
              <b>312 筆</b>
              <div>48,260</div>
            </div>
            <div className="card">
              <div className="muted">金流撥款</div>
              <b>310 筆</b>
              <div>46,710</div>
            </div>
            <div className="card">
              <div className="muted">電子發票</div>
              <b>311 張</b>
              <div>48,100</div>
            </div>
          </div>
          {" "}
          <div className="h" style={{ margin: "8px 0 4px" }}>對不上的項目（2 筆）</div>
          <table>
            <tbody>
              <tr>
                <th>訂單</th>
                <th>網站</th>
                <th>金流</th>
                <th>發票</th>
              </tr>
              <tr data-k="r1">
                <td>
                  #1188
                  <div className="muted">NT$ 160</div>
                </td>
                <td>已付款</td>
                <td>已退款</td>
                <td>未作廢</td>
              </tr>
              <tr data-k="r2">
                <td>
                  #1203
                  <div className="muted">NT$ 80</div>
                </td>
                <td>已付款</td>
                <td>沒有這筆</td>
                <td>沒有</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="chips" style={{ margin: "8px 0" }}>
            <button id="d1" className="chip" data-set="d=one">#1188 原因</button>
            <button id="d2" className="chip" data-set="d=two">#1203 原因</button>
          </div>
          <div data-if="d=one">
            <div className="card" data-k="why">退款後忘了作廢發票</div>
          </div>
          <div data-if="d=two">
            <div className="card" data-k="why">付款 webhook 沒收到，要人工確認</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=rep" />
          <button data-set="d=one" />
          <button data-set="hi=r1" />
          <button data-set="d=two" />
          <button data-set="hi=r2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
