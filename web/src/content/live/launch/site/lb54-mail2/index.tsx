// lb54-mail2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "收件匣"
export { css }

export default function Lb54Mail2() {
  return (
    <>
      {" "}
      <div className="top">收件匣</div>
      <div className="list">
        <div className="m ok">
          <small>雲端監控 · 20:06</small>
          <b>✅［已恢復］shop-staging 健康檢查恢復正常</b>
        </div>
        <div className="m">
          <small>雲端監控 · 20:03</small>
          <b>🚨［告警］shop-staging 健康檢查失敗：3 個地區無回應</b>
        </div>
      </div>
      {" "}
    </>
  )
}
