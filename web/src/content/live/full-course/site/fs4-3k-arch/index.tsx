// fs4-3k-arch:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩種網站"
export { css, js }

export default function Fs43kArch() {
  return (
    <>
      {" "}
      <div className="page" data-v="guess" data-hi="none" data-a="0">
        {" "}
        <nav>
          <button type="button" data-set="v=guess">猜猜看</button>
          <button type="button" data-set="v=static">靜態網站</button>
          <button type="button" data-set="v=back">有後端</button>
          <button type="button" data-set="v=cost">費用</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">哪些網站需要「後端」？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">① 餐廳的菜單介紹頁</div>
            {" "}
            <div className="card" data-k="two">② 可以預訂麵包的網站</div>
            {" "}
            <div className="card">③ 個人作品集</div>
            {" "}
          </div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-if="a=1" data-k="ans">
            {"只有 "}
            <b>②</b>
            {" 需要。判斷：要不要存資料、要不要登入、每個人看到的是不是不一樣。"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=static">
          {" "}
          <div className="ttl">靜態網站：像發傳單</div>
          {" "}
          <div className="col" data-k="dia">
            <div className="card">📱 客人的瀏覽器</div>
            <div className="muted">要首頁 ↓　↑ 一模一樣的檔案</div>
            <div className="card">
              🗂 檔案主機
              <div className="muted">index.html、圖片</div>
            </div>
          </div>
          {" "}
          <div className="card" data-k="cap" style={{ marginTop: "8px" }}>適合介紹、作品集、菜單。很便宜，常常免費（例如 GitHub Pages、Cloudflare Pages）</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=back">
          {" "}
          <div className="ttl">有後端：像開店接單</div>
          {" "}
          <div className="col">
            <div className="card">📱 客人的瀏覽器</div>
            <div className="muted">送出訂單 ↓　↑ 你的訂單 A-1024</div>
            {" "}
            <div className="card" data-k="srv">
              ⚙️ 伺服器（後端）
              <div className="muted">會算、會記、會檢查</div>
            </div>
            {" "}
            <div className="card" data-k="db">
              🗄 資料庫
              <div className="muted">訂單、會員</div>
            </div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "6px" }}>例如 Cloud Run ＋ 資料庫</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cost">
          {" "}
          <div className="ttl">每月大約多少？</div>
          {" "}
          <div className="sub">小店、每天 50 張訂單</div>
          {" "}
          <table data-k="chart">
            <tbody>
              <tr>
                <td>靜態主機</td>
                <td>NT$ 0</td>
              </tr>
              <tr>
                <td>雲端平台（後端）</td>
                <td>NT$ 0–50</td>
              </tr>
              <tr>
                <td>託管資料庫</td>
                <td>NT$ 0–300</td>
              </tr>
              <tr>
                <td>網域</td>
                <td>約 NT$ 40</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-k="side">
            <b>看三件事</b>
            <br />
            ① 有沒有免費額度
            <br />
            ② 依用量還是固定月費
            <br />
            ③ 最低每月要付多少
            <div className="muted">數字會變，以官網價目表為準</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先看需求，再挑服務</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">不存資料 → 靜態網站</div>
            {" "}
            <div className="card">要存、要登入 → 後端＋資料庫</div>
            {" "}
            <div className="card">費用看免費額度和計費方式</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=guess" />
          <button data-set="v=static" />
          <button data-set="hi=dia" />
          <button data-set="hi=cap" />
          <button data-set="v=back" />
          <button data-set="hi=srv" />
          <button data-set="hi=db" />
          <button data-set="a=1" />
          <button data-set="hi=ans" />
          <button data-set="v=cost" />
          <button data-set="hi=chart" />
          <button data-set="hi=side" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
