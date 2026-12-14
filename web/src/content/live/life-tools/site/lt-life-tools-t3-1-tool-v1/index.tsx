// lt-life-tools-t3-1-tool-v1:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "名牌列印工具"
export { css, js }

export default function LtLifeToolsT31ToolV1() {
  return (
    <>
      {" "}
      <div id="app" data-v="1">
        {" "}
        <aside className="controls">
          {" "}
          <div className="h">名牌列印工具</div>
          {" "}
          <div className="hint">
            一行一人：
            <b>姓名, 單位</b>
            （逗號或 Tab 分隔）
          </div>
          {" "}
          <div className="box">
            {" "}
            <textarea id="list" placeholder="把名單貼在這裡" />
            {" "}
            <button className="paste" data-paste="comma" aria-label="貼上文字名單" />
            {" "}
            <button className="paste" data-paste="sheet" aria-label="貼上從試算表複製的名單" />
            {" "}
            <button className="paste" data-paste="long" aria-label="貼上很長的名字" />
            {" "}
            <button className="paste" data-paste="blank" aria-label="貼上夾著空行的名單" />
            {" "}
            <button className="paste" data-paste="one" aria-label="貼上只有一個人的名單" />
            {" "}
          </div>
          {" "}
          <div className="row">
            <button id="clear" className="btn ghost">清空</button>
            <span id="count" className="count">共 0 張</span>
          </div>
          {" "}
        </aside>
        {" "}
        <main className="sheets" id="sheets">
          <div className="empty">貼上名單後，名牌會排在這裡</div>
        </main>
        {" "}
      </div>
      {" "}
    </>
  )
}
