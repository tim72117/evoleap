// fs18-2a-bill:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳單報表"
export { css, js }

export default function Fs182aBill() {
  return (
    <>
      {" "}
      <div className="page" data-v="r" data-hi="none">
        {" "}
        <section data-if="v=r">
          {" "}
          <div className="muted">☁ 帳單／報表・11 月 1–9 日</div>
          <div className="ttl">本月費用 NT$86</div>
          <div className="sub">預算 NT$300 的 29%</div>
          <table>
            <tbody>
              <tr>
                <th>服務</th>
                <th>項目</th>
                <th>費用</th>
              </tr>
              <tr data-k="i1">
                <td>Cloud SQL</td>
                <td>執行時間</td>
                <td>NT$38</td>
              </tr>
              <tr>
                <td>Cloud Run</td>
                <td>CPU、記憶體</td>
                <td>NT$26</td>
              </tr>
              <tr data-k="i3">
                <td>Artifact Registry</td>
                <td>映像檔儲存</td>
                <td>NT$14</td>
              </tr>
              <tr>
                <td>網路</td>
                <td>傳到台灣以外</td>
                <td>NT$8</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=r" />
          <button data-set="hi=i1" />
          <button data-set="hi=i3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
