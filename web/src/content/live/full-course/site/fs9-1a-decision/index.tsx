// fs9-1a-decision:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "要用哪一種資料庫"
export { css, js }

export default function Fs91aDecision() {
  return (
    <>
      {" "}
      <div className="page" data-v="cond" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=cond">條件</button>
          <button type="button" data-set="v=cmp">比較表</button>
          <button type="button" data-set="v=rec">建議</button>
        </nav>
        {" "}
        <section data-if="v=cond">
          {" "}
          <div className="muted mono">docs/decisions/database.md</div>
          <div className="ttl">小森烘焙要用哪一種資料庫</div>
          <div className="col">
            <div className="card" data-k="run">放在 Cloud Run：容器裡的檔案會消失</div>
            <div className="card" data-k="n">一天約 50 筆訂單，週末早上會擠</div>
            <div className="card" data-k="future">之後要會員登入、線上付款，月底看營收</div>
            <div className="card" data-k="cost">每月幾百塊可以</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cmp">
          {" "}
          <div className="ttl">每一列是你的一個需求</div>
          <table>
            <tbody>
              <tr>
                <th>需求</th>
                <th>檔案</th>
                <th>SQLite</th>
                <th>Postgres</th>
                <th>Firestore</th>
              </tr>
              <tr data-k="q1">
                <td>重啟後資料還在</td>
                <td>✗</td>
                <td>✗</td>
                <td>✓</td>
                <td>✓</td>
              </tr>
              <tr data-k="q2">
                <td>同時下單不蓋掉</td>
                <td>✗</td>
                <td>△</td>
                <td>✓</td>
                <td>✓</td>
              </tr>
              <tr data-k="q3">
                <td>訂單對得上會員付款</td>
                <td>✗</td>
                <td>✓</td>
                <td>✓</td>
                <td>△</td>
              </tr>
              <tr data-k="q4">
                <td>月底統計</td>
                <td>✗</td>
                <td>✓</td>
                <td>✓</td>
                <td>△</td>
              </tr>
              <tr data-k="q5">
                <td>預算內</td>
                <td>✓</td>
                <td>✓</td>
                <td>✓</td>
                <td>✓</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=rec">
          {" "}
          <div className="ttl">建議與理由</div>
          <div className="card" data-k="rec">
            <div className="big">Postgres（雲端代管）</div>
            <div>同時下單不會蓋掉、訂單和會員付款要對得上、月底統計方便，費用在預算內</div>
            <div className="muted">本機開發用 Docker 跑一份測試用的 Postgres</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=cond" />
          <button data-set="hi=run" />
          <button data-set="v=cmp" />
          <button data-set="v=rec" />
          <button data-set="hi=rec" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
