// sw123-sheet-bad:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙預約系統 工作項目"
export { css, js }

export default function Sw123SheetBad() {
  return (
    <>
      {" "}
      <div className="app" id="app">
        {" "}
        <div className="top">
          <div className="doc-icon" />
          <div>
            <div className="doc-name">小森烘焙預約系統 工作項目</div>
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
              <tr className="">
                <th className="rn">2</th>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>顯示本週商品</span>
                </td>
                <td>
                  <span>列出本週可預訂的品項與價格</span>
                </td>
                <td>
                  <span>—</span>
                </td>
                <td>
                  <span>第一版</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">3</th>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>選數量、日期與時段</span>
                </td>
                <td>
                  <span>蛋糕只能選 2 天後的日期</span>
                </td>
                <td>
                  <span>1</span>
                </td>
                <td>
                  <span>第一版</span>
                </td>
              </tr>
              <tr className="split">
                <th className="rn">4</th>
                <td>
                  <span />
                </td>
                <td>
                  <span />
                </td>
                <td>
                  <span>
                    <b className="stray">週日不出現傍晚時段</b>
                  </span>
                </td>
                <td>
                  <span />
                </td>
                <td>
                  <span />
                </td>
              </tr>
              <tr className="">
                <th className="rn">5</th>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>送出預約</span>
                </td>
                <td>
                  <span>送出後畫面顯示訂單內容</span>
                </td>
                <td>
                  <span>2</span>
                </td>
                <td>
                  <span>第一版</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">6</th>
                <td>
                  <span>4</span>
                </td>
                <td>
                  <span>當日取貨清單</span>
                </td>
                <td>
                  <span>店員在平板上 3 步內看到今天的訂單</span>
                </td>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>第一版</span>
                </td>
              </tr>
              <tr className="split">
                <th className="rn">7</th>
                <td>
                  <span />
                </td>
                <td>
                  <span />
                </td>
                <td>
                  <span>
                    <b className="stray">清單依上午、下午、傍晚排好</b>
                  </span>
                </td>
                <td>
                  <span />
                </td>
                <td>
                  <span />
                </td>
              </tr>
              <tr className="">
                <th className="rn">8</th>
                <td>
                  <span>5</span>
                </td>
                <td>
                  <span>蛋糕每日上限</span>
                </td>
                <td>
                  <span>平日滿 8 個、週末滿 12 個就不能再選</span>
                </td>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>之後</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">9</th>
                <td>
                  <span>6</span>
                </td>
                <td>
                  <span>調整蛋糕上限</span>
                </td>
                <td>
                  <span>老闆能分別改平日、週末的上限</span>
                </td>
                <td>
                  <span>5</span>
                </td>
                <td>
                  <span>之後</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">10</th>
                <td>
                  <span>7</span>
                </td>
                <td>
                  <span>訂單確認通知</span>
                </td>
                <td>
                  <span>送出後客人收到一則確認訊息</span>
                </td>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>之後</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">11</th>
                <td>
                  <span>8</span>
                </td>
                <td>
                  <span>取貨前一天提醒</span>
                </td>
                <td>
                  <span>取貨前一天客人收到提醒</span>
                </td>
                <td>
                  <span>7</span>
                </td>
                <td>
                  <span>之後</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">12</th>
                <td>
                  <span>9</span>
                </td>
                <td>
                  <span>列印清單</span>
                </td>
                <td>
                  <span>按一個按鈕印出當日取貨清單</span>
                </td>
                <td>
                  <span>4</span>
                </td>
                <td>
                  <span>之後</span>
                </td>
              </tr>
              <tr className="">
                <th className="rn">13</th>
                <td>
                  <span>10</span>
                </td>
                <td>
                  <span>取消訂單</span>
                </td>
                <td>
                  <span>取貨前一天中午前可以自己取消</span>
                </td>
                <td>
                  <span>3</span>
                </td>
                <td>
                  <span>之後</span>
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
