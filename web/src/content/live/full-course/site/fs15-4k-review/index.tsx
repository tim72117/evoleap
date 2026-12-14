// fs15-4k-review:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "安全審查"
export { css, js }

export default function Fs154kReview() {
  return (
    <>
      {" "}
      <div className="page" data-v="house" data-hi="none" data-n="0" data-f="0">
        {" "}
        <nav>
          <button type="button" data-set="v=house">驗屋</button>
          <button type="button" data-set="v=list">清單</button>
          <button type="button" data-set="v=risk">分級</button>
          <button type="button" data-set="v=after">處理</button>
          <button type="button" data-set="v=why">請別人驗</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=house">
          {" "}
          <div className="ttl">自己蓋的房子，請別人來驗</div>
          <div className="msg me" data-if="n=1|2|3">屋主：我每天都住在裡面，有問題早就發現了吧？</div>
          <div className="msg" data-if="n=2|3">驗屋師：我照清單看：水電、防水、結構……你家浴室的排水坡度是反的。</div>
          <div className="msg me" data-if="n=3">屋主：我住了三個月都沒發現……</div>
          <div className="card" data-k="blind" data-if="n=3">寫程式的人，最難看到自己的漏洞</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">安全審查清單</div>
          <div className="sub">讓檢查不靠記性</div>
          <div className="col">
            <div className="card" data-k="c1">登入與權限：每個人只碰得到自己的東西？</div>
            <div className="card" data-k="c2">輸入：XSS、SQL 注入、上傳檔案</div>
            <div className="card" data-k="c3">機密：金鑰有沒有進程式或紀錄</div>
            <div className="card" data-k="c4">套件：有沒有高風險漏洞</div>
            <div className="card" data-k="c5">錯誤訊息：會不會洩漏程式細節</div>
            <div className="card" data-k="c6">設定：HTTPS、Cookie、管理後台</div>
            <div className="card" data-k="c7">個資：存了哪些、誰看得到</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=risk">
          {" "}
          <div className="ttl">風險 = 影響多大 × 多容易發生</div>
          <table className="mx">
            <tbody>
              <tr>
                <th>影響 ＼ 可能性</th>
                <th>不太可能</th>
                <th>有可能</th>
                <th>很容易</th>
              </tr>
              <tr>
                <td>大</td>
                <td className="m2">中</td>
                <td className="m3" data-k="f3">高</td>
                <td className="m4" data-k="f1">嚴重</td>
              </tr>
              <tr>
                <td>中</td>
                <td className="m1">低</td>
                <td className="m2">中</td>
                <td className="m3" data-k="f2">高</td>
              </tr>
              <tr>
                <td>小</td>
                <td className="m1">低</td>
                <td className="m1" data-k="f4">低</td>
                <td className="m2">中</td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-if="f=1">發現 1：任何會員都看得到別人的訂單</div>
          <div className="card" data-if="f=2">發現 2：錯誤頁面顯示程式細節</div>
          <div className="card" data-if="f=3">發現 3：管理後台沒有兩步驟驗證</div>
          <div className="card" data-if="f=4">發現 4:Cookie 少了一個安全設定</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=after">
          {" "}
          <div className="ttl">分級之後怎麼辦</div>
          <div className="col">
            <div className="card" data-k="a1">
              <span className="tag r">嚴重、高</span>
              {" 上線前修"}
            </div>
            <div className="card" data-k="a2">
              <span className="tag y">中</span>
              {" 排進計畫"}
            </div>
            <div className="card" data-k="a3">
              <span className="tag g">低</span>
              {" 記錄下來"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">AI 說「我檢查過了，沒問題」</div>
          <div className="col">
            <div className="card" data-k="w1">寫的人知道「本來打算怎麼做」</div>
            <div className="card" data-k="w2">就容易看不到「實際做成了什麼」</div>
            <div className="card" data-k="w3">請一個沒看過實作的審查者</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">上線前的安全審查</div>
          <div className="card" data-k="all">
            <div className="big">照清單看 · 依風險分級 · 請別人來驗</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=house" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=blind" />
          <button data-set="v=list" />
          <button data-set="hi=c1" />
          <button data-set="hi=c2" />
          <button data-set="hi=c3" />
          <button data-set="hi=c4" />
          <button data-set="hi=c5" />
          <button data-set="hi=c6" />
          <button data-set="hi=c7" />
          <button data-set="v=risk" />
          <button data-set="f=1" />
          <button data-set="hi=f1" />
          <button data-set="f=2" />
          <button data-set="hi=f2" />
          <button data-set="f=3" />
          <button data-set="hi=f3" />
          <button data-set="f=4" />
          <button data-set="hi=f4" />
          <button data-set="v=after" />
          <button data-set="hi=a1" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="v=why" />
          <button data-set="hi=w2" />
          <button data-set="hi=w1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
