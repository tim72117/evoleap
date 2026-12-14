// lt-l1-1-1-mask:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "貼上之前先遮蔽"
export { css, js }

export default function LtL111Mask() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">貼上之前，先遮蔽</div>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="find">① 找出個資</button>
            {" "}
            <button className="btn" id="mask">② 換成代稱</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="row flow">
          {" "}
          <div className="card msg grow">
            {" "}
            <div className="lbl">
              <span className="tag">真實客戶傳來的訊息</span>
            </div>
            {" "}
            <p>
              你好，我是
              <span className="pii" data-k="店名">晨光麵包坊</span>
              的老闆
              <span className="pii" data-k="姓名">林美華</span>
              ，想做一個預約取貨的網站。
            </p>
            {" "}
            <p>
              {"有問題可以打 "}
              <span className="pii" data-k="電話">0912-000-123</span>
              {"，或寄信到 "}
              <span className="pii" data-k="Email">lin@example.com</span>
              。
            </p>
            {" "}
            <p>
              {"店在 "}
              <span className="pii" data-k="地址">中山路 100 號</span>
              ，週一公休。
            </p>
            {" "}
            <div className="found muted">
              <span className="n">0</span>
              {" 處要先處理："}
              <span className="kinds" />
            </div>
            {" "}
          </div>
          {" "}
          <div className="arrow">
            <svg viewBox="0 0 80 40" width="80" height="40">
              <path d="M4 20 H66 M52 8 L68 20 L52 32" fill="none" stroke="#b9a98f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {" "}
          <div className="card out grow">
            {" "}
            <div className="lbl">
              <span className="tag g">貼給 AI 的版本</span>
            </div>
            {" "}
            <div className="empty muted">還沒處理</div>
            {" "}
            <div className="safe">
              {" "}
              <p>
                你好，我是
                <b>店家A</b>
                的老闆
                <b>老闆A</b>
                ，想做一個預約取貨的網站。
              </p>
              {" "}
              <p>
                {"有問題可以打 "}
                <b>【電話】</b>
                {"，或寄信到 "}
                <b>【Email】</b>
                。
              </p>
              {" "}
              <p>
                {"店在 "}
                <b>【地址】</b>
                ，週一公休。
              </p>
              {" "}
              <div className="ok">
                <span className="tag g">✓ 需求的內容都還在</span>
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="tip muted">要整理的是「需求」，不是「誰說的」：名字、電話、Email、地址換掉，AI 一樣整理得出來。</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
