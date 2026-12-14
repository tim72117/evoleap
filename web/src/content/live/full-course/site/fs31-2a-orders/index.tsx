// fs31-2a-orders:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "今天的訂單"
export { css, js }

export default function Fs312aOrders() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-ver="1" data-f="all">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="ttl">今天的訂單</div>
          <div className="sub">讀 data/orders.csv</div>
          {" "}
          <div data-if="ver=1">
            <table data-k="tb">
              <tbody>
                <tr>
                  <th>單號</th>
                  <th>客人</th>
                  <th>品項</th>
                  <th>取貨</th>
                  <th>付款</th>
                </tr>
                <tr>
                  <td>A101</td>
                  <td>王小姐</td>
                  <td>生日蛋糕</td>
                  <td>11/10</td>
                  <td>未付</td>
                </tr>
                <tr>
                  <td>A102</td>
                  <td>陳先生</td>
                  <td>可頌 x6</td>
                  <td>11/09</td>
                  <td>已付</td>
                </tr>
                <tr>
                  <td>A103</td>
                  <td>林小姐</td>
                  <td>司康 x4</td>
                  <td>11/09</td>
                  <td>未付</td>
                </tr>
                <tr>
                  <td>A104</td>
                  <td>張先生</td>
                  <td>吐司 x2</td>
                  <td>11/11</td>
                  <td>已付</td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
          <div data-if="ver=2">
            {" "}
            <div className="card big" data-k="count">今天要取貨 2 筆・未付款 2 筆</div>
            {" "}
            <div className="chips" style={{ margin: "8px 0" }}>
              <button className="chip" data-k="ftoday" data-set="f=today">只看今天取貨</button>
              <button className="chip" data-k="funpaid" data-set="f=unpaid">只看未付款</button>
            </div>
            {" "}
            <div data-if="f=all">
              <table data-k="tb">
                <tbody>
                  <tr>
                    <th>單號</th>
                    <th>客人</th>
                    <th>品項</th>
                    <th>取貨</th>
                    <th>付款</th>
                  </tr>
                  <tr>
                    <td>A102</td>
                    <td>陳先生</td>
                    <td>可頌 x6</td>
                    <td>11/09</td>
                    <td>已付</td>
                  </tr>
                  <tr>
                    <td>A103</td>
                    <td>林小姐</td>
                    <td>司康 x4</td>
                    <td>11/09</td>
                    <td>未付</td>
                  </tr>
                  <tr>
                    <td>A101</td>
                    <td>王小姐</td>
                    <td>生日蛋糕</td>
                    <td>11/10</td>
                    <td>未付</td>
                  </tr>
                  <tr>
                    <td>A104</td>
                    <td>張先生</td>
                    <td>吐司 x2</td>
                    <td>11/11</td>
                    <td>已付</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {" "}
            <div data-if="f=today">
              <table data-k="tb">
                <tbody>
                  <tr>
                    <th>單號</th>
                    <th>客人</th>
                    <th>品項</th>
                    <th>取貨</th>
                    <th>付款</th>
                  </tr>
                  <tr>
                    <td>A102</td>
                    <td>陳先生</td>
                    <td>可頌 x6</td>
                    <td>11/09</td>
                    <td>已付</td>
                  </tr>
                  <tr>
                    <td>A103</td>
                    <td>林小姐</td>
                    <td>司康 x4</td>
                    <td>11/09</td>
                    <td>未付</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {" "}
            <div data-if="f=unpaid">
              <table data-k="tb">
                <tbody>
                  <tr>
                    <th>單號</th>
                    <th>客人</th>
                    <th>品項</th>
                    <th>取貨</th>
                    <th>付款</th>
                  </tr>
                  <tr>
                    <td>A103</td>
                    <td>林小姐</td>
                    <td>司康 x4</td>
                    <td>11/09</td>
                    <td>未付</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=p" />
          <button data-set="hi=tb" />
          <button data-set="ver=2" />
          <button data-set="hi=count" />
          <button data-set="f=today" />
          <button data-set="hi=ftoday" />
          <button data-set="f=unpaid" />
          <button data-set="hi=funpaid" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
