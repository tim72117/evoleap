// lt-life-tools-t3-2-reel:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "抽籤動畫"
export { css, js }

export default function LtLifeToolsT32Reel() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="ttl">抽籤動畫，拆開來看</div>
        {" "}
        <div className="tabs">
          <button className="tab" data-go="1">先決定</button>
          <button className="tab" data-go="2">再輪換</button>
          <button className="tab" data-go="3">停下來</button>
          <button className="tab" data-go="4">對一對</button>
        </div>
        {" "}
        <div className="strip">
          {" "}
          <div className="fr pick r1">
            <div className="t">按下抽籤的瞬間</div>
            <div className="n">李欣怡</div>
            <div className="k">程式先決定好</div>
          </div>
          {" "}
          <div className="fr r2">
            <div className="t">0.2 秒</div>
            <div className="n f">陳怡君</div>
          </div>
          {" "}
          <div className="fr r2">
            <div className="t">0.5 秒</div>
            <div className="n f">劉建宏</div>
          </div>
          {" "}
          <div className="fr r2">
            <div className="t">0.9 秒</div>
            <div className="n f">許雅筑</div>
          </div>
          {" "}
          <div className="fr r2">
            <div className="t">1.4 秒</div>
            <div className="n f">黃俊傑</div>
          </div>
          {" "}
          <div className="fr stop r3">
            <div className="t">2 秒 · 叮！</div>
            <div className="n">李欣怡</div>
          </div>
          {" "}
        </div>
        {" "}
        <div className="speed r2">越來越慢 ⟶</div>
        {" "}
        <div className="check r4">
          {" "}
          <div className="box">
            {"畫面停在 "}
            <b>李欣怡</b>
          </div>
          {" "}
          <div className="eq">＝</div>
          {" "}
          <div className="box">
            {"已抽中名單新增 "}
            <b>李欣怡</b>
          </div>
          {" "}
          <div className="ok">✓ 動畫只是效果，真正抽中的人要一致</div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
