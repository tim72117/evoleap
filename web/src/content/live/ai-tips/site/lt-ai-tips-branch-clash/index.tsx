// lt-ai-tips-branch-clash:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一份檔案"
export { css, js }

export default function LtAiTipsBranchClash() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="top">
          <div className="ttl">兩個分支，改的是同一份檔案的話……</div>
          {" "}
          <div className="tabs">
            <button className="tab" data-go="1">A 先改</button>
            <button className="tab" data-go="2">B 再改</button>
            <button className="tab" data-go="3">結果</button>
            <button className="tab" data-go="4">正確做法</button>
          </div>
        </div>
        {" "}
        <div className="row one">
          {" "}
          <div className="who wa">
            分支 A
            <br />
            <small>溫暖手作風</small>
          </div>
          {" "}
          <div className="file">
            {" "}
            <div className="fn">styles.css（只有一份）</div>
            {" "}
            <div className="ln l1 r1">
              {"背景：奶油色 "}
              <i>← A 寫的</i>
            </div>
            {" "}
            <div className="ln l2 r1 a2">
              {"字體：手寫感 "}
              <i>← A 寫的</i>
            </div>
            {" "}
            <div className="ln l2 r2 b2">
              {"字體：細黑體 "}
              <i>← B 蓋掉了</i>
            </div>
            {" "}
            <div className="ln l3 r2">
              {"邊框：細灰線 "}
              <i>← B 寫的</i>
            </div>
            {" "}
          </div>
          {" "}
          <div className="who wb r2">
            分支 B
            <br />
            <small>簡約風</small>
          </div>
          {" "}
        </div>
        {" "}
        <div className="res r3">
          結果：兩種風格混在一起，
          <b>兩個版本都壞了</b>
          ，也比較不出來
        </div>
        {" "}
        <div className="row two r4">
          {" "}
          <div className="who wa">分支 A</div>
          <div className="file small">
            <div className="fn">A 自己的 styles.css</div>
            <div className="ln">溫暖手作風 ✓</div>
          </div>
          {" "}
          <div className="file small">
            <div className="fn">B 自己的 styles.css</div>
            <div className="ln">簡約風 ✓</div>
          </div>
          <div className="who wb">分支 B</div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
