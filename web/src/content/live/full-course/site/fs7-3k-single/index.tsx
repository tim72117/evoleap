// fs7-3k-single:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一件事只放一個地方"
export { css, js }

export default function Fs73kSingle() {
  return (
    <>
      {" "}
      <div className="page" data-v="story" data-hi="none" data-n="1" data-e="no" data-e2="no">
        {"\n"}
        <nav>
          <button type="button" data-set="v=story">一通請求</button>
          <button type="button" data-set="v=copies">四份</button>
          <button type="button" data-set="v=one">單一來源</button>
          <button type="button" data-set="v=footer">頁尾</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=story">
          {"\n"}
          <div className="ttl">一個小故事</div>
          {"\n"}
          <div className="msg" data-k="boss">
            <b>店長</b>
            ：店裡的電話換了，網站上的電話幫我改一下喔！
          </div>
          {"\n"}
          <div className="msg" data-k="cust" data-if="n=2">
            <b>客人</b>
            ：我照預約頁上的電話打，一直是空號耶……
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=copies">
          {"\n"}
          <div className="sub">電話寫在 4 個地方</div>
          <table>
            <tbody>
              <tr>
                <td>首頁 index.html</td>
                <td>
                  <span data-if="e=no">02-2345-6789</span>
                  <span data-if="e=yes">04-2255-8080</span>
                </td>
              </tr>
              <tr>
                <td>關於 about.html</td>
                <td>
                  <span data-if="e=no">02-2345-6789</span>
                  <span data-if="e=yes">04-2255-8080</span>
                </td>
              </tr>
              <tr data-k="miss">
                <td>預約 booking.html</td>
                <td>
                  <span data-if="e=no">02 2345-6789</span>
                  <span data-if="e=yes">02 2345-6789</span>
                </td>
              </tr>
              <tr>
                <td>頁尾 footer.html</td>
                <td>
                  <span data-if="e=no">02-2345-6789</span>
                  <span data-if="e=yes">04-2255-8080</span>
                </td>
              </tr>
            </tbody>
          </table>
          {"\n"}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="e=yes">請 AI 改電話</button>
          </div>
          {"\n"}
          <div className="muted" data-if="e=yes">搜尋到 3 個改好了，預約頁寫法不同，漏掉了</div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=one">
          {"\n"}
          <div className="card" data-k="src">
            <span className="mono">site.config.js</span>
            <br />
            {"phone: "}
            <b>
              <span data-if="e2=no">"02-2345-6789"</span>
              <span data-if="e2=yes">"04-2255-8080"</span>
            </b>
          </div>
          {"\n"}
          <div className="muted">↓ 四個頁面都來這裡拿</div>
          <table>
            <tbody>
              <tr>
                <td>首頁</td>
                <td>
                  <span data-if="e2=no">02-2345-6789</span>
                  <span data-if="e2=yes">04-2255-8080</span>
                </td>
              </tr>
              <tr>
                <td>關於</td>
                <td>
                  <span data-if="e2=no">02-2345-6789</span>
                  <span data-if="e2=yes">04-2255-8080</span>
                </td>
              </tr>
              <tr>
                <td>預約</td>
                <td>
                  <span data-if="e2=no">02-2345-6789</span>
                  <span data-if="e2=yes">04-2255-8080</span>
                </td>
              </tr>
              <tr>
                <td>頁尾</td>
                <td>
                  <span data-if="e2=no">02-2345-6789</span>
                  <span data-if="e2=yes">04-2255-8080</span>
                </td>
              </tr>
            </tbody>
          </table>
          {"\n"}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="e2=yes">改電話</button>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=footer">
          {"\n"}
          <div className="ttl">畫面也一樣</div>
          {"\n"}
          <div className="sub">src/pages/booking.html</div>
          {"\n"}
          <div className="code" data-k="diff">
            {"  <footer>\n"}
            <span className="del">{"-  <p>電話 02 2345-6789　地址 台中市…</p>"}</span>
            {"\n"}
            <span className="del">{"-  <p>營業時間 10:00–18:00</p>"}</span>
            {"\n"}
            <span className="add">{"+  <site-footer></site-footer>"}</span>
            {"\n  </footer>"}
          </div>
          {"\n"}
          <div className="card" data-k="list" style={{ marginTop: "8px" }}>常見的重複：電話、地址、營業時間、價格、商品清單、頁首、頁尾、按鈕樣式</div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">同一件事只放一個地方</div>
          {"\n"}
          <div className="col">
            {"\n  "}
            <div className="card" data-k="only">其他地方都去那裡拿</div>
            {"\n  "}
            <div className="card" data-k="sign">改一件事要去好幾個地方，就是該收斂的訊號</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="hi=boss" />
          <button data-set="v=copies" />
          <button data-set="e=yes" />
          <button data-set="hi=miss" />
          <button data-set="v=story" />
          <button data-set="n=2" />
          <button data-set="hi=cust" />
          <button data-set="v=one" />
          <button data-set="hi=src" />
          <button data-set="e2=yes" />
          <button data-set="v=footer" />
          <button data-set="hi=diff" />
          <button data-set="hi=list" />
          <button data-set="v=end" />
          <button data-set="hi=only" />
          <button data-set="hi=sign" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
