// lt-life-tools-t3-1-mess:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "讀書會名牌.doc"
export { css }

export default function LtLifeToolsT31Mess() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="bar">
          <span className="doc">讀書會名牌.doc — 文書軟體</span>
          <span className="tools">B  I  U  │  表格  │  版面配置</span>
          <span className="clock">⏰ 明天就要用</span>
        </div>
        {" "}
        <div className="desk">
          {" "}
          <div className="pg">
            {" "}
            <table>
              <tbody>
                <tr>
                  <td>
                    <b>陳怡君</b>
                    <i>行銷部</i>
                  </td>
                  <td>
                    <b>林家豪</b>
                    <i>業務部</i>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>王佩珊</b>
                    <i>人資部</i>
                  </td>
                  <td>
                    <b>張志明</b>
                    <i>研發部</i>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>李欣怡</b>
                    <i>財務部</i>
                  </td>
                  <td>
                    <b>黃俊傑</b>
                    <i>業務部</i>
                  </td>
                </tr>
                <tr className="bad" id="bad">
                  <td>
                    <b>吳雅雯</b>
                    <i>行銷部</i>
                  </td>
                  <td className="caret">▍</td>
                </tr>
              </tbody>
            </table>
            {" "}
            <div className="blank">（這半頁是空白）</div>
            {" "}
            <div className="pn">第 1 頁</div>
            {" "}
          </div>
          {" "}
          <div className="pg p2">
            {" "}
            <table className="tilt">
              <tbody>
                <tr>
                  <td>
                    <b>吳雅</b>
                  </td>
                  <td>
                    <i>雯 行銷部</i>
                  </td>
                </tr>
                <tr>
                  <td>
                    <i>劉建宏 研發部</i>
                  </td>
                  <td>
                    <b>蔡淑</b>
                  </td>
                </tr>
              </tbody>
            </table>
            {" "}
            <div className="pn">第 2 頁</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="todo">還有 5 個名字沒貼…</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
