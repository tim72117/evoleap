// fs30-1a-bakery:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙"
export { css, js }

export default function Fs301aBakery() {
  return (
    <>
      {" "}
      <div className="page" data-v="site" data-hi="none" data-v2="before">
        {" "}
        <nav>
          <button type="button" data-set="v=site">網站</button>
          <button type="button" data-set="v=diff">比一比</button>
        </nav>
        {" "}
        <section data-if="v=site">
          {" "}
          <div data-if="v2=before">
            <div className="bk">
              <div className="hd">
                <b>小森烘焙</b>
                <span>關於　麵包</span>
              </div>
              <div className="bd">
                <h3>關於我們</h3>
                <p>巷口的小烘焙坊，每天早上現烤。</p>
                <h3>今天的麵包</h3>
                <p>伯爵茶蛋糕・原味司康・肉桂捲</p>
              </div>
              <div className="ft" data-k="foot">小森烘焙・台北市</div>
            </div>
          </div>
          <div data-if="v2=vague">
            <div className="bk v">
              <div className="hd" data-k="hdr">
                <b>小森烘焙 Komori Bakery</b>
                <span>About　Menu　Hours</span>
              </div>
              <div className="banner" data-k="banner">新開幕！全館九折</div>
              <div className="bd">
                <h3>關於我們</h3>
                <p>巷口的小烘焙坊，每天早上現烤。</p>
                <div data-k="hours">
                  <h3>Opening Hours 營業時間</h3>
                  <p>每天 9:00–18:00（歡迎來電）</p>
                </div>
                <h3>今天的麵包</h3>
                <p>伯爵茶蛋糕・原味司康・肉桂捲</p>
              </div>
              <div className="ft" data-k="foot">© Komori Bakery — Follow us!</div>
            </div>
          </div>
          <div data-if="v2=clear">
            <div className="bk">
              <div className="hd">
                <b>小森烘焙</b>
                <span>關於　麵包</span>
              </div>
              <div className="bd">
                <h3>關於我們</h3>
                <p>巷口的小烘焙坊，每天早上現烤。</p>
                <div data-k="hours">
                  <h3>營業時間</h3>
                  <table>
                    <tbody>
                      <tr>
                        <td>週二～週日</td>
                        <td>9:00–18:00</td>
                      </tr>
                      <tr>
                        <td>週一</td>
                        <td>公休</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <h3>今天的麵包</h3>
                <p>伯爵茶蛋糕・原味司康・肉桂捲</p>
              </div>
              <div className="ft" data-k="foot">小森烘焙・台北市</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=diff">
          {" "}
          <div className="ttl">同一個任務，兩次</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="one">
              <span className="tag r">一句話</span>
              {" 改 2 個檔、7 處；4 處沒要求；營業時間寫錯"}
            </div>
            {" "}
            <div className="card" data-k="two">
              <span className="tag g">任務卡</span>
              {" 改 2 個檔、2 處；全部是要求的；附測試和截圖"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=site" />
          <button data-set="v2=vague" />
          <button data-set="hi=banner" />
          <button data-set="hi=hdr" />
          <button data-set="hi=hours" />
          <button data-set="v2=before" />
          <button data-set="v2=clear" />
          <button data-set="v=diff" />
          <button data-set="hi=two" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
