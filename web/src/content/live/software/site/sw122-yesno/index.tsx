// sw122-yesno:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "驗收條件檢查機"
export { css, js }

export default function Sw122Yesno() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">驗收條件檢查機</div>
          {" "}
          <span className="muted rule">能回答「是」或「否」，才算能檢查</span>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="runAll">全部檢查</button>
            {" "}
            <button className="btn" id="fix">照回饋修改</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="tbl card">
          {" "}
          <div className="th">
            <span>工作項目</span>
            <span>驗收條件</span>
            <span>能檢查嗎？</span>
          </div>
          {" "}
          <button className="tr" id="a1" data-ok="1">
            <span>取貨日期與時段選擇</span>
            <span>已滿 15 筆的時段無法選擇</span>
            <span className="res" />
          </button>
          {" "}
          <button className="tr" id="a2" data-ok="0" data-why="多簡單才算簡單？">
            <span>今日取貨清單</span>
            <span className="t">
              <span className="old">後台要很簡單</span>
              <span className="new">店員在平板上 3 步內看到今天要取貨的訂單</span>
            </span>
            <span className="res" />
          </button>
          {" "}
          <button className="tr" id="a3" data-ok="0" data-why="哪幾種通知？什麼時候發？">
            <span>簡訊通知</span>
            <span className="t">
              <span className="old">通知要方便</span>
              <span className="new">下單後收到訂單確認簡訊</span>
            </span>
            <span className="res" />
          </button>
          {" "}
          <div className="tr add" id="a3b">
            <span>簡訊通知（拆出來）</span>
            <span>取貨前一天收到提醒簡訊</span>
            <span className="res2">
              <span className="tag g">✓ 是／否</span>
              <span className="tag b">新拆出</span>
            </span>
          </div>
          {" "}
          <button className="tr" id="a4" data-ok="1">
            <span>生日蛋糕上限</span>
            <span>當天已滿上限時，那一天不能再選生日蛋糕</span>
            <span className="res" />
          </button>
          {" "}
          <button className="tr" id="a5" data-ok="1">
            <span>取消訂單</span>
            <span>取貨前一天中午過後，取消按鈕不能按</span>
            <span className="res" />
          </button>
          {" "}
        </div>
        {" "}
        <div className="foot muted">
          <span className="n">0</span>
          {" 條能檢查 · "}
          <span className="m">0</span>
          {" 條要改"}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
