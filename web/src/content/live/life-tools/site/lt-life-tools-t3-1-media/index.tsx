// lt-life-tools-t3-1-media:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "列印樣式"
export { css, js }

export default function LtLifeToolsT31Media() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          {" "}
          <div className="ttl">同一個網頁，兩種樣子</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">在螢幕上</button>
            <button className="tab" data-go="2">印出來</button>
            <button className="tab" data-go="3">背後的一句話</button>
          </div>
          {" "}
        </div>
        {" "}
        <div className="stage">
          {" "}
          <div className="side">
            {" "}
            <div className="lab">🖥 螢幕</div>
            {" "}
            <div className="scr">
              {" "}
              <div className="ctl">
                <div className="t">名單</div>
                <div className="ta" />
                <div className="b">清空</div>
              </div>
              {" "}
              <div className="mini">
                <i>陳怡君</i>
                <i>林家豪</i>
                <i>王佩珊</i>
                <i>張志明</i>
                <i>李欣怡</i>
                <i>黃俊傑</i>
                <i>吳雅雯</i>
                <i>劉建宏</i>
              </div>
              {" "}
            </div>
            {" "}
            <div className="cap">要貼名單、按按鈕，輸入區得在</div>
            {" "}
          </div>
          {" "}
          <div className="arrow r2">
            ⟶
            <span>按 ⌘＋P</span>
          </div>
          {" "}
          <div className="side r2">
            {" "}
            <div className="lab">🖨 紙上</div>
            {" "}
            <div className="paper">
              {" "}
              <div className="ghost r2">
                輸入區、按鈕
                <br />
                <b>不印</b>
              </div>
              {" "}
              <div className="mini big">
                <i>陳怡君</i>
                <i>林家豪</i>
                <i>王佩珊</i>
                <i>張志明</i>
                <i>李欣怡</i>
                <i>黃俊傑</i>
                <i>吳雅雯</i>
                <i>劉建宏</i>
              </div>
              {" "}
            </div>
            {" "}
            <div className="cap">紙上只要名牌</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="code r3">
          <span className="mono">{"@media print { .輸入區, .按鈕 { display: none; } }"}</span>
          <span className="say">
            意思是：「印出來的時候，把輸入區和按鈕藏起來」。這叫
            <b>列印樣式</b>
            ，AI 會幫你寫。
          </span>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
