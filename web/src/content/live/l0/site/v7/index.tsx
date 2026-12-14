// v7:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙｜預約取貨"
export { css, js }

export default function V7() {
  return (
    <>
      {" "}
      <header className="site-header">
        {" "}
        <div className="bar">
          {" "}
          <a className="brand" href="#top">🌲 小森烘焙</a>
          {" "}
          <nav id="nav">
            {" "}
            <a href="#products">本週商品</a>
            {" "}
            <a href="#flow">預約流程</a>
            {" "}
            <a href="#hours">營業時間</a>
            {" "}
            <a href="#faq">常見問題</a>
            {" "}
            <a href="#access">交通資訊</a>
            {" "}
          </nav>
          {" "}
          <button className="menu-btn" id="menuBtn" aria-expanded="false" aria-controls="nav">☰ 選單</button>
          {" "}
        </div>
        {" "}
      </header>
      {" "}
      <main id="top">
        {" "}
        <section className="hero">
          {" "}
          <h1>每天現烤的手作麵包</h1>
          {" "}
          <p>小森烘焙用簡單的食材和慢慢發酵的時間，做出帶著麥香的麵包。先預約，再來取貨，新鮮不用排隊。</p>
          {" "}
          <a className="btn" href="#flow">看預約流程</a>
          {" "}
        </section>
        {" "}
        <section id="products">
          {" "}
          <h2>本週商品</h2>
          {" "}
          <div className="cards">
            {" "}
            <article className="card">
              {" "}
              <div className="pic pic1">🥐</div>
              {" "}
              <h3>奶油可頌</h3>
              {" "}
              <p>外酥內軟，層次分明。</p>
              {" "}
              <div className="row">
                <span className="price">NT$ 55</span>
                <a className="btn small" href="#flow">預約取貨</a>
              </div>
              {" "}
            </article>
            {" "}
            <article className="card">
              {" "}
              <div className="pic pic2">🍞</div>
              {" "}
              <h3>鄉村酸種</h3>
              {" "}
              <p>天然酵母，微酸耐嚼。</p>
              {" "}
              <div className="row">
                <span className="price">NT$ 160</span>
                <a className="btn small" href="#flow">預約取貨</a>
              </div>
              {" "}
            </article>
            {" "}
            <article className="card">
              {" "}
              <div className="pic pic3">🥖</div>
              {" "}
              <h3>核桃法棍</h3>
              {" "}
              <p>脆皮裡藏著核桃香。</p>
              {" "}
              <div className="row">
                <span className="price">NT$ 90</span>
                <a className="btn small" href="#flow">預約取貨</a>
              </div>
              {" "}
            </article>
            {" "}
            <article className="card">
              {" "}
              <div className="pic pic4">🧁</div>
              {" "}
              <h3>肉桂捲</h3>
              {" "}
              <p>肉桂與奶油糖霜。</p>
              {" "}
              <div className="row">
                <span className="price">NT$ 75</span>
                <a className="btn small" href="#flow">預約取貨</a>
              </div>
              {" "}
            </article>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section id="flow">
          {" "}
          <h2>預約流程</h2>
          {" "}
          <ol className="steps">
            {" "}
            <li>
              <strong>選商品</strong>
              看本週商品，決定想要的種類與數量。
            </li>
            {" "}
            <li>
              <strong>來電或訊息預約</strong>
              告知取貨日期、時間與姓名。
            </li>
            {" "}
            <li>
              <strong>等待確認</strong>
              我們會回覆是否額滿，並保留商品。
            </li>
            {" "}
            <li>
              <strong>到店取貨</strong>
              報姓名後付款取貨，保留當天享用。
            </li>
            {" "}
          </ol>
          {" "}
        </section>
        {" "}
        <section id="hours">
          {" "}
          <h2>營業時間與取貨須知</h2>
          {" "}
          <table>
            <tbody>
              <tr>
                <th>星期</th>
                <th>營業時間</th>
                <th>取貨時段</th>
              </tr>
              <tr>
                <td>一</td>
                <td>公休</td>
                <td>—</td>
              </tr>
              <tr>
                <td>二至五</td>
                <td>09:00–18:00</td>
                <td>10:00–17:00</td>
              </tr>
              <tr>
                <td>六、日</td>
                <td>08:00–16:00</td>
                <td>09:00–15:00</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <ul className="notes">
            {" "}
            <li>請於取貨前一天 18:00 前完成預約。</li>
            {" "}
            <li>預約商品只保留 30 分鐘，逾時恕不保留。</li>
            {" "}
            <li>麵包不含防腐劑，請於當天食用完畢。</li>
            {" "}
          </ul>
          {" "}
        </section>
        {" "}
        <section id="faq">
          {" "}
          <h2>常見問題</h2>
          {" "}
          <details>
            {" "}
            <summary>可以現場購買嗎？</summary>
            {" "}
            <p>可以，但熱門商品常在中午前售完，建議先預約。</p>
            {" "}
          </details>
          {" "}
          <details>
            {" "}
            <summary>預約後可以更改嗎？</summary>
            {" "}
            <p>取貨前一天 18:00 前聯絡我們即可更改數量或日期。</p>
            {" "}
          </details>
          {" "}
          <details>
            {" "}
            <summary>有提供宅配嗎？</summary>
            {" "}
            <p>目前只提供到店取貨，暫無宅配服務。</p>
            {" "}
          </details>
          {" "}
        </section>
        {" "}
        <section id="access">
          {" "}
          <h2>交通資訊</h2>
          {" "}
          <p>地址：虛構市桂花區麥穗路 12 號（暫填地址）</p>
          {" "}
          <p>電話：0900-000-000（暫填）</p>
          {" "}
          <p>搭乘公車至「麥穗路口」站，步行約 3 分鐘；店門口有 2 個機車停車位。</p>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
      <footer>
        {" "}
        <p>© 小森烘焙｜本頁為教學用的虛構網站，所有資料皆為暫填。</p>
        {" "}
      </footer>
      {" "}
    </>
  )
}
