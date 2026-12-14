// lb54-mail0:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "收件匣"
export { css }

export default function Lb54Mail0() {
  return (
    <>
      {" "}
      <div className="top">收件匣</div>
      <div className="list">
        <div className="empty">還沒有告警信</div>
      </div>
      {" "}
    </>
  )
}
