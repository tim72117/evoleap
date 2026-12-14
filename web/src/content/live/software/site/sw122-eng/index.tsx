// sw122-eng:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "和工程師C的對話"
export { css, js }

export default function Sw122Eng() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">和工程師C的對話</div>
          <button className="btn" id="next">看下一則</button>
        </div>
        {" "}
        <div className="notes">
          <div className="note" id="note1">後台要很簡單</div>
          <div className="note" id="note2">通知要方便</div>
          <div className="note" id="note3">生日蛋糕有上限</div>
        </div>
        {" "}
        <div className="msgs">
          <div className="m me" id="m1" data-show="1">
            <b className="who">你</b>
            這是整理好的需求清單，麻煩你了。
          </div>
          <div className="m" id="m2" data-show="2">
            <b className="who">工程師C</b>
            簡單是多簡單？
          </div>
          <div className="m" id="m3" data-show="3">
            <b className="who">工程師C</b>
            通知是哪幾種？什麼時候發？
          </div>
          <div className="m" id="m4" data-show="4">
            <b className="who">工程師C</b>
            所以我要做什麼？做到怎樣算完成？
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
