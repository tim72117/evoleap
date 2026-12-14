// lt-life-tools-T1-1-ipo:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "講義：輸入 → 處理 → 輸出"
export { css, js }

export default function LtLifeToolsT11Ipo() {
  return (
    <>
      {" "}
      <main className="board">
        {" "}
        <h1>每個小工具，都是三件事</h1>
        {" "}
        <p className="lead">點一下每一格，看看分帳計算機要寫什麼</p>
        {" "}
        <div className="row">
          {" "}
          <button className="box in" data-x="in">
            {" "}
            <svg viewBox="0 0 80 80" className="ico">
              <rect x="10" y="22" width="60" height="36" rx="8" fill="none" stroke="currentColor" strokeWidth="5" />
              <path d="M22 40h20" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              <path d="M48 30v20" stroke="currentColor" strokeWidth="4" />
            </svg>
            {" "}
            <b>輸入</b>
            <span className="q">要使用者填什麼？</span>
            {" "}
            <span className="a">總金額、人數</span>
            {" "}
          </button>
          {" "}
          <svg className="arrow" viewBox="0 0 60 40">
            <path d="M4 20h44M36 8l14 12-14 12" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {" "}
          <button className="box proc" data-x="proc">
            {" "}
            <svg viewBox="0 0 80 80" className="ico">
              <circle cx="40" cy="40" r="14" fill="none" stroke="currentColor" strokeWidth="5" />
              <path d="M40 12v10M40 58v10M12 40h10M58 40h10M20 20l7 7M53 53l7 7M60 20l-7 7M27 53l-7 7" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
            {" "}
            <b>處理</b>
            <span className="q">怎麼算？</span>
            {" "}
            <span className="a">總金額 ÷ 人數</span>
            {" "}
          </button>
          {" "}
          <svg className="arrow" viewBox="0 0 60 40">
            <path d="M4 20h44M36 8l14 12-14 12" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {" "}
          <button className="box out" data-x="out">
            {" "}
            <svg viewBox="0 0 80 80" className="ico">
              <rect x="14" y="12" width="52" height="56" rx="8" fill="none" stroke="currentColor" strokeWidth="5" />
              <path d="M26 30h28M26 42h28M26 54h16" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
            {" "}
            <b>輸出</b>
            <span className="q">要顯示什麼？</span>
            {" "}
            <span className="a">每人應付，輸入時立刻更新</span>
            {" "}
          </button>
          {" "}
        </div>
        {" "}
        <p className="foot" id="foot">把這三行寫進提示詞，AI 就知道要做什麼</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
