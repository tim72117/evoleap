// fs14-5k-envs:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩個世界"
export { css, js }

export default function Fs145kEnvs() {
  return (
    <>
      {" "}
      <div className="page" data-v="msg" data-hi="none" data-n="0" data-w="0" data-l="0">
        {" "}
        <nav>
          <button type="button" data-set="v=msg">客服</button>
          <button type="button" data-set="v=worlds">兩個世界</button>
          <button type="button" data-set="v=logs">紀錄</button>
          <button type="button" data-set="v=order">查法</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=msg">
          {" "}
          <div className="ttl">網站上線一週，客服收到訊息</div>
          <div className="msg" data-if="n=1|2|3">客人 A：我付完款，畫面就一片白，到底有沒有成功？</div>
          <div className="msg" data-if="n=2|3">客人 B：我也是！付款後白畫面</div>
          <div className="msg me" data-if="n=2|3">抱歉造成困擾，我們馬上查！</div>
          <div className="card" data-k="ok" data-if="n=3">
            你在自己的電腦上試了 10 次：
            <b>每次都成功</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=worlds">
          {" "}
          <div className="ttl">你的電腦 vs 正式環境</div>
          <table>
            <tbody>
              <tr>
                <th />
                <th>你的電腦</th>
                <th>正式環境</th>
              </tr>
              <tr data-k="r1" data-if="w=1|2|3|4">
                <td>
                  <b>設定</b>
                </td>
                <td>.env 都填好了</td>
                <td>少了一個 PAYMENT_KEY</td>
              </tr>
              <tr data-k="r2" data-if="w=2|3|4">
                <td>
                  <b>資料</b>
                </td>
                <td>10 筆測試訂單</td>
                <td>3 萬筆真實訂單，有人名字是表情符號</td>
              </tr>
              <tr data-k="r3" data-if="w=3|4">
                <td>
                  <b>使用者</b>
                </td>
                <td>只有你，最新瀏覽器</td>
                <td>各種手機，很多人同時用</td>
              </tr>
              <tr data-k="r4" data-if="w=4">
                <td>
                  <b>機器與時區</b>
                </td>
                <td>一台，台灣時間</td>
                <td>好幾台，預設 UTC</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=logs">
          {" "}
          <div className="ttl">紀錄(logs)：正式環境的黑盒子</div>
          <div className="sub">每次出事，寫下幾點、哪一頁、什麼錯</div>
          <div className="code" data-k="line">14:02:11 ERROR 付款失敗：缺少設定 PAYMENT_KEY  /checkout/confirm</div>
          <div className="card" data-k="why" data-if="l=1">原因就在這裡：正式環境少了一個設定</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=order">
          {" "}
          <div className="ttl">查正式環境錯誤的順序</div>
          <div className="col">
            <div className="card" data-k="o1">1. 看紀錄</div>
            <div className="card" data-k="o2">2. 篩出錯誤（一天可能幾萬行）</div>
            <div className="card" data-k="o3">3. 跟本機的設定比對</div>
            <div className="card" data-k="safe">找到原因後，在本機或測試環境修好、驗證，再上線</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">本機重現不了？</div>
          <div className="card" data-k="all">
            <div className="big">找環境差異，線索在紀錄裡</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=msg" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=ok" />
          <button data-set="v=worlds" />
          <button data-set="w=1" />
          <button data-set="hi=r1" />
          <button data-set="w=2" />
          <button data-set="hi=r2" />
          <button data-set="w=3" />
          <button data-set="hi=r3" />
          <button data-set="w=4" />
          <button data-set="hi=r4" />
          <button data-set="v=logs" />
          <button data-set="hi=line" />
          <button data-set="l=1" />
          <button data-set="v=order" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="hi=safe" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
