// fs4-3a-adr:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "0001-tech-choice.md"
export { css, js }

export default function Fs43aAdr() {
  return (
    <>
      {" "}
      <div className="page" data-v="d" data-hi="none">
        {" "}
        <section data-if="v=d">
          {" "}
          <div className="sub">docs/decisions/0001-tech-choice.md</div>
          {" "}
          <div className="ttl">技術選擇紀錄 #1</div>
          {" "}
          <div className="muted">背景：要「存訂單、店長登入」→ 需要後端與資料庫；預算每月 300 元內。</div>
          {" "}
          <table data-k="t">
            <tbody>
              <tr>
                <th>方案</th>
                <th>做得到？</th>
                <th>每月</th>
                <th>難度</th>
              </tr>
              <tr>
                <td>A 靜態網站＋表單服務</td>
                <td>△</td>
                <td>0</td>
                <td>低</td>
              </tr>
              <tr>
                <td>B 靜態前端＋Cloud Run＋小型資料庫</td>
                <td>✓</td>
                <td>0–150</td>
                <td>中</td>
              </tr>
              <tr>
                <td>C 租虛擬主機自己管</td>
                <td>✓</td>
                <td>150–300＋維護</td>
                <td>高</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-k="dec">
            <b>決定：B。</b>
            做得到全部需求、量小幾乎免費、不用顧主機。
            <br />
            <b>何時重新考慮：</b>
            每天超過 1,000 張訂單，或要收線上付款。
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=t" />
          <button data-set="hi=dec" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
