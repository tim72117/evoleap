// fs9-4a-csv:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "reports 資料夾"
export { css, js }

export default function Fs94aCsv() {
  return (
    <>
      {" "}
      <div className="page" data-v="t1" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=t1">賣最好三樣</button>
          <button type="button" data-set="v=t2">很久沒來</button>
          <button type="button" data-set="v=t3">週末平日</button>
        </nav>
        {" "}
        <section data-if="v=t1">
          {" "}
          <div className="muted mono">reports/top-products.csv</div>
          <div className="ttl">上個月賣最好的三樣</div>
          <table>
            <tbody>
              <tr>
                <th>name</th>
                <th>qty</th>
                <th>revenue</th>
              </tr>
              <tr>
                <td>可頌</td>
                <td>412</td>
                <td>26780</td>
              </tr>
              <tr>
                <td>肉桂捲</td>
                <td>288</td>
                <td>23040</td>
              </tr>
              <tr>
                <td>鄉村麵包</td>
                <td>140</td>
                <td>16800</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=t2">
          {" "}
          <div className="muted mono">reports/inactive-members.csv</div>
          <div className="ttl">很久沒來的會員</div>
          <div className="sub">超過 60 天沒有已付款訂單，以前至少買過 2 次</div>
          <table>
            <tbody>
              <tr>
                <th>member</th>
                <th>last_order</th>
                <th>days</th>
              </tr>
              <tr>
                <td>王小姐</td>
                <td>2026-08-02</td>
                <td>99</td>
              </tr>
              <tr>
                <td>陳先生</td>
                <td>2026-08-21</td>
                <td>80</td>
              </tr>
              <tr>
                <td>林小姐</td>
                <td>2026-09-03</td>
                <td>67</td>
              </tr>
            </tbody>
          </table>
          <div className="card" style={{ marginTop: "8px" }}>可以寄一張回訪優惠</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=t3">
          {" "}
          <div className="muted mono">reports/weekend-vs-weekday.csv</div>
          <div className="ttl">平均一天賣多少</div>
          <table>
            <tbody>
              <tr>
                <th>day_type</th>
                <th>days</th>
                <th>avg_revenue</th>
              </tr>
              <tr>
                <td>weekend</td>
                <td>8</td>
                <td>4950</td>
              </tr>
              <tr>
                <td>weekday</td>
                <td>22</td>
                <td>2310</td>
              </tr>
            </tbody>
          </table>
          <div className="card" style={{ marginTop: "8px" }}>週末平均一天是平日的兩倍多，早上可以多烤一批</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=t1" />
          <button data-set="v=t2" />
          <button data-set="v=t3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
