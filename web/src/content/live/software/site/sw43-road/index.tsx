// sw43-road:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw43-road"
export { css, js }

export default function Sw43Road() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h1>接下來的路</h1>
        <ol className="road">
          <li className="on done">
            <b>環境就緒</b>
            <small>今天</small>
          </li>
          <li className="">
            <b>版本管理</b>
            <small>Git、還原、分支</small>
          </li>
          <li className="">
            <b>整理結構</b>
            <small>搬檔、README</small>
          </li>
          <li className="">
            <b>上線必備</b>
            <small>SEO、流量分析</small>
          </li>
          <li className="">
            <b>自動化測試</b>
            <small>防止改壞</small>
          </li>
          <li className="">
            <b>AI Agent 整合應用</b>
            <small>下一門課</small>
          </li>
        </ol>
        <div className="btns">
          <button id="next">下一站</button>
        </div>
      </div>
      {" "}
    </>
  )
}
