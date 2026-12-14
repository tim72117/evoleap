// launch33-home:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙｜今天適合吃什麼"
export { css, js }

export default function Launch33Home() {
  return (
    <>
      {" "}
      <header className="top" style={{ "--brand": "#b45309" } as React.CSSProperties}>
        <div className="logo">
          <i />
          小森烘焙
        </div>
        <span className="sp" />
        <span className="who">首頁</span>
      </header>
      {" "}
      <div className="wrap">
        {" "}
        <div className="hero">
          {" "}
          <div>
            <h1>今天適合吃什麼？</h1>
            <p className="muted">依今天台北的天氣，推薦一款麵包。</p>
          </div>
          {" "}
          <div className="wx card" id="ok">
            {" "}
            <div className="sun" />
            {" "}
            <div>
              <div className="t">28°C　晴</div>
              <div className="muted">降雨機率 10%</div>
            </div>
            {" "}
            <div className="pick">
              推薦：
              <b>冰鎮檸檬塔</b>
            </div>
            {" "}
            <div className="src mono">資料來源：天氣資料平台（經由 /api/weather）</div>
            {" "}
          </div>
          {" "}
          <div className="wx card fb hide" id="fb">
            {" "}
            <div className="cloud" />
            {" "}
            <div>
              <div className="t">天氣資料暫時拿不到</div>
              <div className="muted">不影響訂購，商品照常販售。</div>
            </div>
            {" "}
            <div className="pick">
              今日推薦：
              <b>招牌可頌</b>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="tools">
          <button className="btn ghost small" id="down">模擬：天氣服務沒回應</button>
          <button className="btn ghost small" id="up">恢復正常</button>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
