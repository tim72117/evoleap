// sw133-sheet:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙 會員集點 工作項目"
export { css, js }

export default function Sw133Sheet() {
  return (
    <>
      {" "}
      <div className="app" id="app">
        {" "}
        <div className="top">
          <div className="doc-icon" />
          <div>
            <div className="doc-name">小森烘焙 會員集點 工作項目</div>
            <div className="doc-sub">試算表 · 課程範例（虛構）</div>
          </div>
        </div>
        {" "}
        <div className="tools">
          <span className="cellref">A1</span>
          <button className="tool main" id="paste">貼上</button>
          <button className="tool">復原</button>
          <button className="tool">篩選</button>
          <span className="hint">從 AI 的回覆複製表格，選好 A1 再貼上</span>
        </div>
        {" "}
        <div className="gridwrap">
          {" "}
          <table>
            <colgroup>
              <col style={{ width: "44px" }} />
              <col className="c-a" />
              <col className="c-b" />
              <col className="c-c" />
              <col className="c-d" />
              <col className="c-e" />
            </colgroup>
            <thead>
              <tr>
                <th />
                <th>A</th>
                <th>B</th>
                <th>C</th>
                <th>D</th>
                <th>E</th>
              </tr>
            </thead>
            <tbody className="data">
              <tr className="head-row">
                <th className="rn">1</th>
                <td className="sel">
                  <span>順序</span>
                </td>
                <td>
                  <span>工作項目</span>
                </td>
                <td>
                  <span>驗收條件</span>
                </td>
                <td>
                  <span>要先做完</span>
                </td>
                <td>
                  <span>版本</span>
                </td>
              </tr>
            </tbody>
            <tbody className="data v1">
              <tr className="v1">
                <th className="rn">2</th>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>用手機號碼建立會員</span>
                </td>
                <td>
                  <span>輸入 10 碼手機就能建立；同一支手機不能重複</span>
                </td>
                <td>
                  <span>—</span>
                </td>
                <td>
                  <span>
                    <i className="tag first">第一版</i>
                  </span>
                </td>
              </tr>
              <tr className="v1">
                <th className="rn">3</th>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>店員結帳時加點</span>
                </td>
                <td>
                  <span>每 100 元 1 點；只有店員帳號能加點</span>
                </td>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>
                    <i className="tag first">第一版</i>
                  </span>
                </td>
              </tr>
              <tr className="v1 flag f-login">
                <th className="rn">4</th>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>會員登入頁面</span>
                </td>
                <td>
                  <span>客人用密碼登入</span>
                </td>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>
                    <i className="tag first">第一版</i>
                  </span>
                </td>
              </tr>
              <tr className="v1 flag f-vague">
                <th className="rn">5</th>
                <td>
                  <span>4</span>
                </td>
                <td>
                  <span>客人查看點數</span>
                </td>
                <td>
                  <span>點數頁面好用、清楚</span>
                </td>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>
                    <i className="tag first">第一版</i>
                  </span>
                </td>
              </tr>
              <tr className="v1">
                <th className="rn">6</th>
                <td>
                  <span>5</span>
                </td>
                <td>
                  <span>10 點換小蛋糕</span>
                </td>
                <td>
                  <span>滿 10 點才能兌換；兌換後扣 10 點</span>
                </td>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>
                    <i className="tag first">第一版</i>
                  </span>
                </td>
              </tr>
            </tbody>
            <tbody className="data later">
              <tr className="">
                <th className="rn">7</th>
                <td>
                  <span>6</span>
                </td>
                <td>
                  <span>點數一年過期</span>
                </td>
                <td>
                  <span>最後一次消費滿一年，點數歸零</span>
                </td>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>
                    <i className="tag">之後</i>
                  </span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">8</th>
                <td>
                  <span>7</span>
                </td>
                <td>
                  <span>生日月折價券</span>
                </td>
                <td>
                  <span>（待之後再談）</span>
                </td>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>
                    <i className="tag">之後</i>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
