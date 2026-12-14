// fb-sched:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小安的點心教室"
export { css }

export default function FbSched() {
  return (
    <>
      {" "}
      <div className="cover" />
      {" "}
      <header className="head">
        <div className="avatar">🧁</div>
        <div>
          <h2>小安的點心教室</h2>
          <p>粉絲專頁 · 1,280 人追蹤</p>
        </div>
      </header>
      {" "}
      <main>
        {" "}
        <div className="tabs">
          <span>貼文</span>
          <span className="on">排程中的貼文</span>
        </div>
        {" "}
        <article className="post new" id="post">
          {" "}
          <div className="meta">
            <b>小安的點心教室</b>
            {" · 排程：今天 15:30"}
          </div>
          {" "}
          <p className="text">（測試）這是用程式發的第一篇貼文</p>
          {" "}
          <span className="badge">還沒公開，只有管理員看得到</span>
          {" "}
        </article>
        {" "}
      </main>
      {" "}
    </>
  )
}
