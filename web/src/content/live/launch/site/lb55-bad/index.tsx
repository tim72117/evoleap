// lb55-bad:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "shop · 版本"
export { css }

export default function Lb55Bad() {
  return (
    <>
      {" "}
      <div className="bar">
        <span className="lg" />
        雲端主控台
        <span className="crumb">/ Cloud Run / shop / 版本</span>
      </div>
      {" "}
      <div className="pg">
        <h1>shop</h1>
        <div className="sub">asia-east1 · https://shop.example.app</div>
        {" "}
        <div className="traffic" id="traffic">
          <div className="t-bad" style={{ width: "100%" }}>shop-00013　100%</div>
        </div>
        {" "}
        <div className="legend">目前流量分配</div>
        {" "}
        <table id="revs">
          <tbody>
            <tr>
              <th>版本</th>
              <th>標籤</th>
              <th>部署時間</th>
              <th>錯誤率（1 小時）</th>
              <th>流量</th>
            </tr>
            <tr className="hot" id="r13">
              <td>shop-00013</td>
              <td>v1.1.0</td>
              <td>11/08 19:42</td>
              <td>
                <span className="pill p-bad">38%</span>
              </td>
              <td className="pct">100%</td>
            </tr>
            <tr id="r12">
              <td>shop-00012</td>
              <td>v1.0.2</td>
              <td>11/02 14:10</td>
              <td>
                <span className="pill p-ok">0.1%</span>
              </td>
              <td className="pct">0%</td>
            </tr>
            <tr id="r11">
              <td>shop-00011</td>
              <td>v1.0.1</td>
              <td>10/28 10:03</td>
              <td>
                <span className="pill p-idle">—</span>
              </td>
              <td className="pct">0%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  )
}
