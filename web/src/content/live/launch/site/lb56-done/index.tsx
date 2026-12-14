// lb56-done:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "演練計畫"
export { css }

export default function Lb56Done() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h2>演練計畫</h2>
        <div className="grid">
          <div className="n ok">
            <b>🗄 正式資料庫 shop-db</b>
            <span>只讀，不改</span>
          </div>
          <div className="a">
            時間點還原
            <i>→</i>
            14:00
          </div>
          <div className="n ok">
            <b>🗄 複本 shop-db-drill</b>
            <span>與 14:00 的正式資料一致 ✓</span>
          </div>
          <div className="r">↓ 兩邊各讀一次 ↓</div>
          <div className="n cmp">
            <b>⚖ 比對腳本</b>
            <span>每張表：筆數 + 內容雜湊</span>
          </div>
        </div>
      </div>
      {" "}
    </>
  )
}
