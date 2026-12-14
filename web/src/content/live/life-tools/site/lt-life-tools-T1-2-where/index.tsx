// lt-life-tools-T1-2-where:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "講義：清單存在哪裡"
export { css, js }

export default function LtLifeToolsT12Where() {
  return (
    <>
      {" "}
      <main className="board" id="board">
        {" "}
        <h1>清單存在哪裡？</h1>
        {" "}
        <p className="lead" id="lead">存在「這台電腦的這個瀏覽器」的小抽屜裡，不會上傳</p>
        {" "}
        <div className="scene">
          {" "}
          <div className="pc" id="pc1">
            {" "}
            <div className="pc-name">你的電腦</div>
            {" "}
            <div className="br" id="brA">
              <div className="br-name">瀏覽器 A（平常用的）</div>
              {" "}
              <div className="drawer" id="drawerA">
                <span className="dl">抽屜：localStorage</span>
                <span className="chip">牛奶 ✓</span>
                <span className="chip">洗碗精</span>
                <span className="chip">衛生紙</span>
              </div>
            </div>
            {" "}
            <div className="br" id="brB">
              <div className="br-name">瀏覽器 B</div>
              {" "}
              <div className="drawer">
                <span className="dl">抽屜：localStorage</span>
                <span className="none">（空的）</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="side">
            {" "}
            <div className="cloud" id="cloud">
              <svg viewBox="0 0 120 70">
                <path d="M30 60h62a20 20 0 0 0 0-40 28 28 0 0 0-52-6A22 22 0 0 0 30 60z" fill="#fff" stroke="#b9ad9b" strokeWidth="4" />
                <path d="M45 25l30 30M75 25l-30 30" stroke="#c2412d" strokeWidth="6" strokeLinecap="round" />
              </svg>
              <span>不會上傳到雲端</span>
            </div>
            {" "}
            <div className="pc small" id="pc2">
              <div className="pc-name">另一台電腦</div>
              <div className="drawer">
                <span className="dl">抽屜</span>
                <span className="none">（空的）</span>
              </div>
            </div>
            {" "}
            <div className="file gone" id="file">
              📄 shopping-list-backup.json
              <small>備份檔：帶著走、匯入就回來</small>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="ops">
          {" "}
          <button className="op" id="op-clear">清除瀏覽資料</button>
          {" "}
          <button className="op" id="op-switch">換一個瀏覽器</button>
          {" "}
          <button className="op" id="op-pc">換一台電腦</button>
          {" "}
          <button className="op" id="op-backup">匯出備份檔</button>
          {" "}
        </div>
        {" "}
      </main>
      {" "}
    </>
  )
}
