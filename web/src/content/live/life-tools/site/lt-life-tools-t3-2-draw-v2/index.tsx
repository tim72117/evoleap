// lt-life-tools-t3-2-draw-v2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "抽籤分組"
export { css, js }

export default function LtLifeToolsT32DrawV2() {
  return (
    <>
      {" "}
      <div id="app" data-v="2">
        {" "}
        <aside className="controls">
          {" "}
          <div className="h">抽籤分組</div>
          {" "}
          <div className="hint">一行一人：姓名, 單位</div>
          {" "}
          <div className="box">
            {" "}
            <textarea id="list" placeholder="把名單貼在這裡" />
            {" "}
            <button className="paste" data-paste="p12" aria-label="貼上 12 人名單" />
            {" "}
            <button className="paste" data-paste="p3" aria-label="貼上 3 人名單" />
            {" "}
            <button className="paste" data-paste="dup" aria-label="貼上有同名者的名單" />
            {" "}
          </div>
          {" "}
          <div className="row">
            <button id="clear" className="btn ghost">清空</button>
            <span className="count" id="total">共 0 人</span>
          </div>
          {" "}
        </aside>
        {" "}
        <main className="main">
          {" "}
          <section className="draw">
            {" "}
            <div className="show" id="show">按「抽籤」開始</div>
            {" "}
            <div className="acts">
              <button className="btn big" id="draw">🎲 抽籤</button>
              <button className="btn ghost" id="reset">重設</button>
            </div>
            {" "}
            <div className="msg" id="msg" />
            {" "}
          </section>
          {" "}
          <section className="drawn" data-need="2">
            {" "}
            <div className="sh">
              {"已抽中 "}
              <span className="left" id="left" />
            </div>
            {" "}
            <ol id="drawn" />
            {" "}
          </section>
          {" "}
          <section className="grp" data-need="3">
            {" "}
            <div className="sh">
              {"隨機分組 "}
              <input id="groups" type="number" defaultValue="3" min="1" />
              {" 組 "}
              <button className="btn" id="split">分組</button>
            </div>
            {" "}
            <div className="gmsg" id="gmsg" />
            {" "}
            <div className="gout" id="gout" />
            {" "}
          </section>
          {" "}
        </main>
        {" "}
      </div>
      {" "}
    </>
  )
}
