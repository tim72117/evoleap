// fs9-1k-store:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "訂單放在哪"
export { css, js }

export default function Fs91kStore() {
  return (
    <>
      {" "}
      <div className="page" data-v="race" data-hi="none" data-n="0" data-lost="no" data-o="file" data-best="no" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=race">兩個人同時</button>
          <button type="button" data-set="v=db">資料庫</button>
          <button type="button" data-set="v=opts">四種選擇</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=race">
          {" "}
          <div className="ttl">兩位客人同時下單</div>
          <div className="nodes">
            <div className="node" data-k="a">
              客人甲
              <small />
            </div>
            <div className="node" data-k="sv">
              伺服器
              <small />
            </div>
            <div className="node" data-k="b">
              客人乙
              <small />
            </div>
            <div className="node" data-k="file">
              orders.json
              <small>一個檔案</small>
            </div>
          </div>
          <div className="line " data-k="n1" data-if="n=1|2|3|4">
            <span className="who">甲 → 伺服器</span>
            訂 2 個可頌；讀出 5 筆
          </div>
          <div className="line " data-k="n2" data-if="n=2|3|4">
            <span className="who">乙 → 伺服器</span>
            訂 1 個肉桂捲；也讀到 5 筆
          </div>
          <div className="line warn" data-k="n3" data-if="n=3|4">
            <span className="who">伺服器 → 檔案</span>
            寫回 6 筆（5 筆＋甲）
          </div>
          <div className="line bad" data-k="n4" data-if="n=4">
            <span className="who">伺服器 → 檔案</span>
            寫回 6 筆（5 筆＋乙）
          </div>
          <div className="card" data-k="lost" data-if="lost=yes">
            檔案只有 6 筆：
            <b>甲的訂單不見了</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=db">
          {" "}
          <div className="ttl">資料庫在管什麼</div>
          <div className="col">
            <div className="card" data-k="queue">
              很多人同時寫：
              <b>排隊一筆一筆寫</b>
              ，7 筆都在
            </div>
            <div className="card" data-k="find">很快地查詢、加總、排序</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=opts">
          {" "}
          <div className="ttl">資料可以放哪裡？</div>
          <div className="chips">
            <button className="chip" data-set="o=file">檔案</button>
            <button className="chip" data-set="o=sqlite">SQLite</button>
            <button className="chip" data-set="o=pg">Postgres</button>
            <button className="chip" data-set="o=fs">Firestore</button>
          </div>
          <div className="card" data-k="opt" data-if="o=file">
            <div className="big">檔案</div>
            <div className="h">一本筆記本</div>
            <div className="muted">最簡單；兩個人同時寫會互相蓋掉。適合放設定、很少改的資料</div>
          </div>
          <div className="card" data-k="opt" data-if="o=sqlite">
            <div className="big">SQLite</div>
            <div className="h">抽屜裡的檔案櫃</div>
            <div className="muted">一個檔案就是一個資料庫，能查詢、速度快；好幾台伺服器要共用就麻煩</div>
          </div>
          <div className="card" data-k="opt" data-if="o=pg">
            <div className="big">Postgres</div>
            <div className="h">銀行金庫</div>
            <div className="muted">獨立的資料庫伺服器，很多人同時讀寫也穩；要另外開服務，每月有費用</div>
          </div>
          <div className="card" data-k="opt" data-if="o=fs">
            <div className="big">Firestore</div>
            <div className="h">雲端共用筆記本</div>
            <div className="muted">雲端文件資料庫，手機和網頁即時同步；複雜統計比較麻煩</div>
          </div>
          <div className="card" data-k="best" data-if="best=yes" style={{ marginTop: "8px" }}>沒有最好的，只有最適合你現在的</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">資料少又很少改 → 檔案就夠</div>
            <div className="card" data-k="b">很多人同時寫、要查詢加總 → 需要資料庫</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">只有自己用的記帳小工具</div>
          <div className="sub">放在自己的電腦上，偶爾想查「這個月花最多的是什麼」</div>
          <table>
            <tbody>
              <tr>
                <th>選擇</th>
                <th>適合嗎</th>
              </tr>
              <tr data-k="qpg">
                <td>Postgres</td>
                <td>
                  <span data-if="a=yes">太重：不需要另外開伺服器</span>
                </td>
              </tr>
              <tr data-k="qsq">
                <td>SQLite</td>
                <td>
                  <span data-if="a=yes">✓ 一個檔案，又能查詢加總</span>
                </td>
              </tr>
              <tr data-k="qfs">
                <td>Firestore</td>
                <td>
                  <span data-if="a=yes">即時同步用不到，統計麻煩</span>
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=file" />
          <button data-set="hi=sv" />
          <button data-set="n=1" />
          <button data-set="hi=n1" />
          <button data-set="n=2" />
          <button data-set="hi=n2" />
          <button data-set="n=3" />
          <button data-set="hi=n3" />
          <button data-set="n=4" />
          <button data-set="hi=n4" />
          <button data-set="lost=yes" />
          <button data-set="hi=lost" />
          <button data-set="v=db" />
          <button data-set="hi=queue" />
          <button data-set="hi=find" />
          <button data-set="v=opts" />
          <button data-set="o=file" />
          <button data-set="hi=opt" />
          <button data-set="o=sqlite" />
          <button data-set="o=pg" />
          <button data-set="o=fs" />
          <button data-set="best=yes" />
          <button data-set="hi=best" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
          <button data-set="hi=qsq" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
