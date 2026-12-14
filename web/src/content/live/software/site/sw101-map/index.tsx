// sw101-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw101-map"
export { css, js }

export default function Sw101Map() {
  return (
    <>
      {" "}
      <div className="wrap" data-s="0">
        <h1>一個檔案管了太多事</h1>
        <div className="main">
          <b>main.js</b>
          <small>420 行</small>
        </div>
        <div className="jobs">
          <div className="j nav">
            <b>導覽列</b>
            <small />
            <em />
          </div>
          <div className="j work">
            <b>作品列表</b>
            <small>用 formatDate() 排序</small>
            <em />
          </div>
          <div className="j post">
            <b>文章日期</b>
            <small>用 formatDate() 顯示</small>
            <em />
          </div>
          <div className="j form">
            <b>聯絡表單</b>
            <small />
            <em />
          </div>
          <div className="j dark">
            <b>深色模式</b>
            <small />
            <em />
          </div>
        </div>
        <div className="btns">
          <button id="edit">改 formatDate：11/09 改成 11 月 9 日</button>
          <button id="see">看作品列表</button>
        </div>
      </div>
      {" "}
    </>
  )
}
