// lp22-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "什麼時候需要資料庫"
export { css }

export default function Lp22Map() {
  return (
    <>
      {" "}
      <section id="s1">
        <h2>資料放在記憶體裡</h2>
        <div className="flow">
          <div className="node ok">
            <b>伺服器開著</b>
            <span>記得阿哲的 2 個可頌</span>
          </div>
          <div className="arrow">
            關掉再開
            <i>→</i>
          </div>
          <div className="node bad">
            <b>伺服器重開</b>
            <span>又變回 20 個</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s2">
        <h2>兩位客人同時按下送出</h2>
        <div className="flow">
          <div className="node ">
            <b>客人甲</b>
            <span>訂 2 個可頌</span>
          </div>
          <div className="node ">
            <b>客人乙</b>
            <span>訂 1 個肉桂捲</span>
          </div>
          <div className="arrow">
            伺服器
            <i>→</i>
          </div>
          <div className="node ">
            <b>reservations.json</b>
            <span>一個檔案，目前 5 筆</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s3">
        <h2>兩個人讀到一樣的 5 筆</h2>
        <table>
          <tbody>
            <tr>
              <td>順序</td>
              <td>做了什麼</td>
            </tr>
            <tr>
              <td>1</td>
              <td>處理甲：讀出 5 筆</td>
            </tr>
            <tr>
              <td>2</td>
              <td>處理乙：也讀到 5 筆</td>
            </tr>
            <tr>
              <td>3</td>
              <td>寫回 6 筆（加甲）</td>
            </tr>
            <tr>
              <td>4</td>
              <td>寫回 6 筆（加乙），把甲蓋掉</td>
            </tr>
          </tbody>
        </table>
      </section>
      {" "}
      <section id="s4">
        <h2>甲的預約不見了</h2>
        <div className="note">只剩 6 筆，而且沒有任何錯誤訊息</div>
      </section>
      {" "}
      <section id="s5">
        <h2>資料庫：讓寫入排隊</h2>
        <div className="flow">
          <div className="node ">
            <b>很多人同時寫</b>
          </div>
          <div className="arrow">
            排好隊
            <i>→</i>
          </div>
          <div className="node ok">
            <b>資料庫</b>
            <span>一筆一筆寫入：7 筆都在</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s6">
        <h2>四種常見的選擇</h2>
        <div className="list">
          <div className="node ">
            <b>檔案</b>
            <span>像筆記本：同時寫會互相蓋掉</span>
          </div>
          <div className="node ">
            <b>SQLite</b>
            <span>像抽屜檔案櫃：一個檔案就是資料庫</span>
          </div>
          <div className="node ">
            <b>Postgres</b>
            <span>像銀行金庫：獨立的資料庫伺服器</span>
          </div>
          <div className="node ">
            <b>Firestore</b>
            <span>像雲端共用筆記本：即時同步</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s7">
        <h2>docs/decisions/database.md</h2>
        <p>條件：後端放 Cloud Run，一天約 30 筆，週末早上會擠</p>
        <table>
          <tbody>
            <tr>
              <td>需求</td>
              <td>檔案</td>
              <td>SQLite</td>
              <td>Postgres</td>
              <td>Firestore</td>
            </tr>
            <tr>
              <td>容器換掉還在</td>
              <td>否</td>
              <td>否</td>
              <td>是</td>
              <td>是</td>
            </tr>
            <tr>
              <td>同時預約穩</td>
              <td>否</td>
              <td>普通</td>
              <td>是</td>
              <td>是</td>
            </tr>
            <tr>
              <td>月底統計</td>
              <td>麻煩</td>
              <td>方便</td>
              <td>方便</td>
              <td>麻煩</td>
            </tr>
            <tr>
              <td>對上會員付款</td>
              <td>麻煩</td>
              <td>方便</td>
              <td>方便</td>
              <td>普通</td>
            </tr>
          </tbody>
        </table>
        <div className="note">決定：Postgres（Cloud SQL 代管）。開著就計費，費用以官方價格頁為準</div>
      </section>
      {" "}
      <section id="s8">
        <h2>每一列都是你的需求</h2>
        <table>
          <tbody>
            <tr>
              <td>需求</td>
              <td>檔案</td>
              <td>SQLite</td>
              <td>Postgres</td>
              <td>Firestore</td>
            </tr>
            <tr>
              <td>容器換掉還在</td>
              <td>否</td>
              <td>否</td>
              <td>是</td>
              <td>是</td>
            </tr>
            <tr>
              <td>同時預約穩</td>
              <td>否</td>
              <td>普通</td>
              <td>是</td>
              <td>是</td>
            </tr>
            <tr>
              <td>月底統計</td>
              <td>麻煩</td>
              <td>方便</td>
              <td>方便</td>
              <td>麻煩</td>
            </tr>
            <tr>
              <td>對上會員付款</td>
              <td>麻煩</td>
              <td>方便</td>
              <td>方便</td>
              <td>普通</td>
            </tr>
          </tbody>
        </table>
        <div className="note">條件寫錯，結論也會錯，只有你看得出來</div>
      </section>
      {" "}
      <div className="tail" />
      {" "}
    </>
  )
}
