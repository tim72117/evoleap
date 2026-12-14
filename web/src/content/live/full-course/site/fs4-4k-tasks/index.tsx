// fs4-4k-tasks:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "拆成工作項目"
export { css, js }

export default function Fs44kTasks() {
  return (
    <>
      {" "}
      <div className="page" data-v="huge" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=huge">太大</button>
          <button type="button" data-set="v=split">拆小</button>
          <button type="button" data-set="v=order">排先後</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=huge">
          {" "}
          <div className="ttl">大象要切成小塊吃</div>
          {" "}
          <div className="card big" data-k="huge">📦 做好線上預訂網站</div>
          {" "}
          <div className="col" style={{ marginTop: "8px" }}>
            <div className="card">做多久？</div>
            <div className="card">做到哪算完成？</div>
            <div className="card">從哪裡開始？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=split">
          {" "}
          <div className="col" data-k="grid">
            <div className="card it">
              <b>建立專案骨架</b>
              <div className="muted" data-k="ck">完成條件：npm run dev 看得到首頁</div>
            </div>
            <div className="card it">
              <b>首頁列出麵包</b>
              <div className="muted" data-k="ck">完成條件：手機上看得到 3 種麵包和價格</div>
            </div>
            <div className="card it">
              <b>選數量與取貨時間</b>
              <div className="muted" data-k="ck">完成條件：不能選今天以前的日期</div>
            </div>
            <div className="card it">
              <b>送出訂單存進資料庫</b>
              <div className="muted" data-k="ck">完成條件：拿到編號，資料庫查得到</div>
            </div>
            <div className="card it">
              <b>店家看今天的訂單</b>
              <div className="muted" data-k="ck">完成條件：登入後只看到今天的</div>
            </div>
            <div className="card it">
              <b>部署上線</b>
              <div className="muted" data-k="ck">完成條件：手機用網址打得開</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=order">
          {" "}
          <div className="ttl">有先後</div>
          {" "}
          <div className="col dag" data-k="dag">
            <div className="card">1 骨架</div>
            <div className="card">
              {"2 首頁　"}
              <span className="tag g" data-k="dep">6 部署：首頁好了就能先上線</span>
            </div>
            <div className="card">3 選數量時間</div>
            <div className="card">4 存訂單</div>
            <div className="card">5 店家看單</div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "6px" }}>後面的要靠前面的才做得了</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">小 · 可以驗證 · 有先後</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">每一項一兩天做得完</div>
            {" "}
            <div className="card" data-k="ok">
              每一項都寫完成條件
              <div className="muted">例如「首頁列出 3 種麵包和價格，手機寬度 390 也不會跑版」</div>
            </div>
            {" "}
            <div className="card">做完一項、驗證一項，再做下一項</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=huge" />
          <button data-set="hi=huge" />
          <button data-set="v=split" />
          <button data-set="hi=grid" />
          <button data-set="hi=ck" />
          <button data-set="v=order" />
          <button data-set="hi=dag" />
          <button data-set="hi=dep" />
          <button data-set="v=end" />
          <button data-set="hi=none" />
          <button data-set="hi=ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
