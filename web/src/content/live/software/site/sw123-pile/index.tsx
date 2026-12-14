// sw123-pile:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "工作項目（上一課的成果）"
export { css, js }

export default function Sw123Pile() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">工作項目（上一課的成果）</div>
          <button className="btn" id="next">拆開大項目</button>
        </div>
        {" "}
        <div className="row">
          <div id="w0" className="node " data-sub="" data-cls="0::">
            顯示本週商品
            <small />
          </div>
          <div id="w1" className="node " data-sub="" data-cls="0::">
            選日期與時段
            <small />
          </div>
          <div id="w2" className="node " data-sub="" data-cls="0::">
            送出預約
            <small />
          </div>
          <div id="w3" className="node " data-sub="" data-cls="0::">
            訂單確認通知
            <small />
          </div>
          <div id="w4" className="node " data-sub="" data-cls="0::">
            蛋糕每日上限
            <small />
          </div>
          <div id="w5" className="node " data-sub="" data-cls="0::">
            取貨前一天提醒
            <small />
          </div>
          <div id="w6" className="node " data-sub="" data-cls="0::">
            取消訂單
            <small />
          </div>
        </div>
        <div className="row" id="split">
          <div id="admin" className="node big" data-sub="這一張特別大" data-cls="0::" data-hide="1">
            後台訂單管理
            <small>這一張特別大</small>
          </div>
          <div id="today" className="node " data-sub="3 步內看到今天的單" data-cls="1:on:" data-show="1">
            當日取貨清單
            <small>3 步內看到今天的單</small>
          </div>
          <div id="print" className="node " data-sub="按一個按鈕印出" data-cls="1:on:" data-show="1">
            列印清單
            <small>按一個按鈕印出</small>
          </div>
          <div id="capset" className="node " data-sub="平日、週末分別設" data-cls="1:on:" data-show="1">
            調整蛋糕上限
            <small>平日、週末分別設</small>
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
