// lt-ai-tips-resume-wrong:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小森烘焙"
export { css }

export default function LtAiTipsResumeWrong() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <header className="hd">
          <div className="logo">小森烘焙</div>
          <nav>
            <a href="#items">本週商品</a>
            <a href="#hours">營業時間</a>
          </nav>
        </header>
        {" "}
        <section className="hero">
          <div className="hero-t">每天早上，現烤的麵包香</div>
          <div className="hero-s">巷口的小烘焙坊，預約取貨不用排隊</div>
        </section>
        {" "}
        <section className="hours" id="hours">
          <div className="ht">營業時間</div>
          <div className="hrow">
            <span>週一至週日</span>
            <b>08:00–22:00</b>
          </div>
          <div className="hrow">
            <span>電話</span>
            <b>02-1234-5678</b>
          </div>
          <div className="hrow">
            <span>本週特價</span>
            <b>全品項 NT$99</b>
          </div>
        </section>
        {" "}
      </div>
      {" "}
    </>
  )
}
