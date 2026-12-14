// lt-ai-tips-branch-simple:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小森烘焙"
export { css }

export default function LtAiTipsBranchSimple() {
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
          <span className="cta">預約取貨</span>
        </section>
        {" "}
        <section className="items" id="items">
          {" "}
          <div className="it">
            <div className="pic p1" />
            <b>鄉村麵包</b>
            <span>外脆內軟，適合抹奶油</span>
          </div>
          {" "}
          <div className="it">
            <div className="pic p2" />
            <b>肉桂捲</b>
            <span>每週三、六限定</span>
          </div>
          {" "}
          <div className="it">
            <div className="pic p3" />
            <b>檸檬磅蛋糕</b>
            <span>酸甜不膩，送禮剛好</span>
          </div>
          {" "}
        </section>
        {" "}
        <div className="tag">分支 B：簡約風</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
