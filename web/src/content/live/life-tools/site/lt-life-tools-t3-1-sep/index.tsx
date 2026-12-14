// lt-life-tools-t3-1-sep:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分隔符號"
export { css, js }

export default function LtLifeToolsT31Sep() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          {" "}
          <div className="ttl">工具怎麼知道哪裡是姓名、哪裡是單位？</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">打字的名單</button>
            <button className="tab" data-go="2">從試算表複製</button>
            <button className="tab" data-go="3">修好之後</button>
          </div>
          {" "}
        </div>
        {" "}
        <div className="rows">
          {" "}
          <div className="line">
            {" "}
            <div className="src">
              陳怡君
              <span className="cut">,</span>
              行銷部
            </div>
            {" "}
            <div className="to">⟶</div>
            {" "}
            <div className="out">
              <span className="cell">陳怡君</span>
              <span className="cell u">行銷部</span>
              <span className="ok">✓</span>
            </div>
            {" "}
            <div className="note">
              看到
              <b>逗號</b>
              就切開
            </div>
            {" "}
          </div>
          {" "}
          <div className="line r2">
            {" "}
            <div className="src sheet">
              <span className="xl">試算表</span>
              陳怡君
              <span className="tabk">⇥ Tab</span>
              行銷部
            </div>
            {" "}
            <div className="to">⟶</div>
            {" "}
            <div className="out">
              <span className="cell wide p2">陳怡君　行銷部</span>
              <span className="bad p2">✗ 黏在一起</span>
              <span className="p3">
                <span className="cell">陳怡君</span>
                <span className="cell u">行銷部</span>
                <span className="ok">✓</span>
              </span>
            </div>
            {" "}
            <div className="note">
              <span className="p2">
                {"欄與欄之間是看不見的 "}
                <b>Tab</b>
                ，工具只認逗號
              </span>
              <span className="p3">請 AI 把 Tab 也當成分隔</span>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
