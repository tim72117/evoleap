// lb52-report:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "errors-week.md"
export { css }

export default function Lb52Report() {
  return (
    <>
      {" "}
      <div className="doc">
        {" "}
        <div className="eb">reports/errors-week.md</div>
        {" "}
        <h1>錯誤摘要：11/03–11/09</h1>
        {" "}
        <p className="lead">共 247 筆錯誤，3 種。第 1 種占 86%，修好它就解決大部分問題。</p>
        {" "}
        <div className="chart" id="chart">
          {" "}
          <div className="row">
            <span className="nm">結帳：delivery.fee 讀不到</span>
            <div className="bar">
              <div className="fill f1" style={{ width: "86%" }} />
            </div>
            <b>212</b>
          </div>
          {" "}
          <div className="row">
            <span className="nm">確認信：郵件服務逾時</span>
            <div className="bar">
              <div className="fill f2" style={{ width: "13%" }} />
            </div>
            <b>31</b>
          </div>
          {" "}
          <div className="row">
            <span className="nm">上傳頭像：檔案太大</span>
            <div className="bar">
              <div className="fill f3" style={{ width: "2%" }} />
            </div>
            <b>4</b>
          </div>
          {" "}
        </div>
        {" "}
        <h2>每一種錯誤</h2>
        {" "}
        <table id="detail">
          <tbody>
            <tr>
              <th>錯誤</th>
              <th>第一次</th>
              <th>最後一次</th>
              <th>建議</th>
            </tr>
            <tr>
              <td>delivery.fee 讀不到</td>
              <td>11/08 19:42</td>
              <td>11/08 20:30</td>
              <td>已退版；修好前先補測試</td>
            </tr>
            <tr>
              <td>郵件服務逾時</td>
              <td>11/04</td>
              <td>11/09</td>
              <td>每天固定發生幾次，加上重試</td>
            </tr>
            <tr>
              <td>頭像檔案太大</td>
              <td>11/06</td>
              <td>11/07</td>
              <td>前端先縮圖，提示上限</td>
            </tr>
          </tbody>
        </table>
        {" "}
        <p className="src">資料來源：scripts/errors.sh 7（Cloud Logging，severity ≥ ERROR）</p>
        {" "}
      </div>
    </>
  )
}
