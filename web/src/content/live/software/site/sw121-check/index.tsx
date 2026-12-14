// sw121-check:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "收到回覆，逐條對照"
export { css, js }

export default function Sw121Check() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">收到回覆，逐條對照</div>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="apply">依回覆更新</button>
            {" "}
            <button className="btn" id="fix">改回老闆的意思</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="chips">
          {" "}
          <div className="chip">
            <span className="st" />
            <b>沒來取貨怎麼辦</b>
            <span className="ans">保留到打烊；第二次沒來停用線上預訂</span>
          </div>
          {" "}
          <div className="chip">
            <span className="st" />
            <b>通知方式</b>
            <span className="ans">簡訊</span>
          </div>
          {" "}
          <div className="chip">
            <span className="st" />
            <b>每個時段幾筆</b>
            <span className="ans">最多 15 筆</span>
          </div>
          {" "}
          <div className="chip">
            <span className="st" />
            <b>蛋糕上限誰調整</b>
            <span className="ans">後台自己改</span>
          </div>
          {" "}
          <div className="chip">
            <span className="st" />
            <b>要看哪些數字</b>
            <span className="ans">每天、每週訂單數</span>
          </div>
          {" "}
        </div>
        {" "}
        <div className="row cmp">
          {" "}
          <div className="card reply">
            {" "}
            <div className="lbl">
              <span className="tag">老闆的回覆</span>
            </div>
            {" "}
            <div className="rl" id="b1">
              1. 客人沒來取貨：保留到當天打烊，之後取消；
              <b>第二次沒來</b>
              就不能再線上預訂
            </div>
            {" "}
            <div className="rl" id="b2">2. 通知用簡訊</div>
            {" "}
            <div className="rl" id="b3">3. 一個時段最多 15 筆訂單</div>
            {" "}
            <div className="rl" id="b4">4. 生日蛋糕上限要能在後台自己改</div>
            {" "}
            <div className="rl" id="b5">5. 要能看到每天、每週的訂單數量</div>
            {" "}
          </div>
          {" "}
          <div className="card grow v3">
            {" "}
            <div className="lbl">
              <span className="tag g">AI 更新的需求清單第 3 版</span>
              {" "}
              <span className="muted">點一條，對照原文</span>
            </div>
            {" "}
            <div className="empty muted">還沒更新</div>
            {" "}
            <button className="vr bad" id="r1" data-ref="b1">
              <span className="mk" />
              沒來取貨：保留到當天打烊後取消；
              <span className="w">沒來一次</span>
              <span className="c">第二次沒來</span>
              就不能再線上預訂
              <span className="note">回覆說的是「第二次」</span>
            </button>
            {" "}
            <button className="vr" id="r2" data-ref="b2">
              <span className="mk" />
              確認與提醒都用簡訊通知
            </button>
            {" "}
            <button className="vr" id="r3" data-ref="b3">
              <span className="mk" />
              每個時段最多 15 筆，滿了不能選
            </button>
            {" "}
            <button className="vr" id="r4" data-ref="b4">
              <span className="mk" />
              生日蛋糕每日上限可在後台調整
            </button>
            {" "}
            <button className="vr" id="r5" data-ref="b5">
              <span className="mk" />
              後台顯示每天、每週的訂單數量
            </button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
