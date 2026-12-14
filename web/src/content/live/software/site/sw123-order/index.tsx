// sw123-order:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "製作順序（箭頭：要先做完前一張）"
export { css, js }

export default function Sw123Order() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">製作順序（箭頭：要先做完前一張）</div>
          <button className="btn" id="next">下一步</button>
        </div>
        {" "}
        <div className="cap">先做的這一段</div>
        <div className="row">
          <div id="o1" className="node " data-sub="" data-cls="2:ok">
            1 顯示本週商品
            <small />
          </div>
          <span className="arr">→</span>
          <div id="o2" className="node " data-sub="" data-cls="2:ok">
            2 選日期與時段
            <small />
          </div>
          <span className="arr">→</span>
          <div id="o3" className="node " data-sub="" data-cls="2:ok">
            3 送出預約
            <small />
          </div>
          <span className="arr">→</span>
          <div id="o4" className="node " data-sub="" data-cls="2:ok">
            4 當日取貨清單
            <small />
          </div>
        </div>
        <div className="cap" data-show="1">接在送出預約、取貨清單後面</div>
        <div className="row" id="rest">
          <div id="o5" className="node " data-sub="要先做完：3" data-cls="2:dim" data-show="1">
            5 蛋糕每日上限
            <small>要先做完：3</small>
          </div>
          <div id="o6" className="node " data-sub="要先做完：5" data-cls="2:dim" data-show="1">
            6 調整上限
            <small>要先做完：5</small>
          </div>
          <div id="o7" className="node " data-sub="要先做完：3" data-cls="2:dim" data-show="1">
            7 確認通知
            <small>要先做完：3</small>
          </div>
          <div id="o8" className="node " data-sub="要先做完：7" data-cls="2:dim" data-show="1">
            8 前一天提醒
            <small>要先做完：7</small>
          </div>
          <div id="o9" className="node " data-sub="要先做完：4" data-cls="2:dim" data-show="1">
            9 列印清單
            <small>要先做完：4</small>
          </div>
          <div id="o10" className="node " data-sub="要先做完：3" data-cls="2:dim" data-show="1">
            10 取消訂單
            <small>要先做完：3</small>
          </div>
        </div>
        <div className="cap" data-show="2">綠色的四張就是第一版</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
