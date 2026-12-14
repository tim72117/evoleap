// fs9-4k-sql:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "跟資料庫說話"
export { css, js }

export default function Fs94kSql() {
  return (
    <>
      {" "}
      <div className="page" data-v="boss" data-hi="none" data-b="0" data-q="1" data-ro="0" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=boss">營運問題</button>
          <button type="button" data-set="v=sql">SQL</button>
          <button type="button" data-set="v=ro">唯讀</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=boss">
          {" "}
          <div className="ttl">一個營運問題</div>
          <div className="msg" data-k="ask">店長：這個月到現在，真的收到錢的訂單有幾筆？一共多少？</div>
          <div className="card" data-k="sqlword" data-if="b=1">
            要問資料庫，就用它聽得懂的話：
            <b>SQL</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sql">
          {" "}
          <div data-if="q=1">
            <div className="code" data-k="sql">
              <div>SELECT * FROM orders</div>
            </div>
          </div>
          <div data-if="q=2">
            <div className="code" data-k="sql">
              <div>SELECT * FROM orders</div>
              <div>WHERE status = 'paid'</div>
            </div>
          </div>
          <div data-if="q=3">
            <div className="code" data-k="sql">
              <div>SELECT member, total FROM orders</div>
              <div>WHERE status = 'paid'</div>
            </div>
          </div>
          <div data-if="q=4|5">
            <div className="code" data-k="sql">
              <div>SELECT COUNT(*), SUM(total) FROM orders</div>
              <div>WHERE status = 'paid'</div>
            </div>
          </div>
          <div style={{ marginTop: "8px" }}>
            <div data-if="q=1">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>member</th>
                    <th>item</th>
                    <th>total</th>
                    <th>status</th>
                    <th>date</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>王小姐</td>
                    <td>可頌×2</td>
                    <td>130</td>
                    <td>paid</td>
                    <td>11/01</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>陳先生</td>
                    <td>肉桂捲×1</td>
                    <td>80</td>
                    <td>canceled</td>
                    <td>11/01</td>
                  </tr>
                  <tr>
                    <td>3</td>
                    <td>林小姐</td>
                    <td>鄉村麵包×2</td>
                    <td>240</td>
                    <td>paid</td>
                    <td>11/02</td>
                  </tr>
                  <tr>
                    <td>4</td>
                    <td>王小姐</td>
                    <td>可頌×3</td>
                    <td>195</td>
                    <td>paid</td>
                    <td>11/03</td>
                  </tr>
                  <tr>
                    <td>5</td>
                    <td>張先生</td>
                    <td>肉桂捲×4</td>
                    <td>320</td>
                    <td>pending</td>
                    <td>11/03</td>
                  </tr>
                  <tr>
                    <td>6</td>
                    <td>陳先生</td>
                    <td>可頌×1</td>
                    <td>65</td>
                    <td>paid</td>
                    <td>11/04</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="q=2">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>member</th>
                    <th>item</th>
                    <th>total</th>
                    <th>status</th>
                    <th>date</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>王小姐</td>
                    <td>可頌×2</td>
                    <td>130</td>
                    <td>paid</td>
                    <td>11/01</td>
                  </tr>
                  <tr>
                    <td>3</td>
                    <td>林小姐</td>
                    <td>鄉村麵包×2</td>
                    <td>240</td>
                    <td>paid</td>
                    <td>11/02</td>
                  </tr>
                  <tr>
                    <td>4</td>
                    <td>王小姐</td>
                    <td>可頌×3</td>
                    <td>195</td>
                    <td>paid</td>
                    <td>11/03</td>
                  </tr>
                  <tr>
                    <td>6</td>
                    <td>陳先生</td>
                    <td>可頌×1</td>
                    <td>65</td>
                    <td>paid</td>
                    <td>11/04</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="q=3">
              <table>
                <tbody>
                  <tr>
                    <th>member</th>
                    <th>total</th>
                  </tr>
                  <tr>
                    <td>王小姐</td>
                    <td>130</td>
                  </tr>
                  <tr>
                    <td>林小姐</td>
                    <td>240</td>
                  </tr>
                  <tr>
                    <td>王小姐</td>
                    <td>195</td>
                  </tr>
                  <tr>
                    <td>陳先生</td>
                    <td>65</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="q=4|5">
              <table>
                <tbody>
                  <tr>
                    <th>COUNT(*)</th>
                    <th>SUM(total)</th>
                  </tr>
                  <tr>
                    <td>4</td>
                    <td>630</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="card" data-k="parts" data-if="q=5" style={{ marginTop: "8px" }}>
            <b>SELECT</b>
            {" 看什麼　"}
            <b>FROM</b>
            {" 哪張表　"}
            <b>WHERE</b>
            {" 什麼條件"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ro">
          {" "}
          <div className="ttl">只能讀的帳號</div>
          <div className="code" data-k="del">
            <div>DELETE FROM orders   -- 一句話刪光所有訂單</div>
          </div>
          <div className="line bad" data-k="deny" data-if="ro=1" style={{ marginTop: "8px" }}>權限不足：這是唯讀帳號</div>
          <div className="card" data-k="safe" data-if="ro=1">查資料：用唯讀帳號，寫錯也不會改到資料</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">SELECT 看什麼・FROM 哪張表・WHERE 什麼條件</div>
            <div className="card" data-k="b">COUNT 數筆數、SUM 加總</div>
            <div className="card" data-k="c">查資料一律用唯讀帳號</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 寫了這句，它在問什麼？</div>
          <div className="code" data-k="q">
            <div>SELECT member FROM orders</div>
            <div>WHERE status = 'pending'</div>
          </div>
          <div style={{ marginTop: "8px" }} data-if="a=yes">
            <table>
              <tbody>
                <tr>
                  <th>member</th>
                  <th>status</th>
                </tr>
                <tr data-k="ans">
                  <td>張先生</td>
                  <td>pending</td>
                </tr>
              </tbody>
            </table>
            <div className="muted">pending 是待付款，paid 才是已付款</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="b=1" />
          <button data-set="hi=ask" />
          <button data-set="v=sql" />
          <button data-set="hi=sql" />
          <button data-set="q=2" />
          <button data-set="q=3" />
          <button data-set="q=4" />
          <button data-set="q=5" />
          <button data-set="hi=parts" />
          <button data-set="v=ro" />
          <button data-set="hi=del" />
          <button data-set="ro=1" />
          <button data-set="hi=deny" />
          <button data-set="hi=safe" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=c" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
