// sw52-cause-note:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "帳單爆掉的原因"
export { css }

export default function Sw52CauseNote() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h2>原因找到了</h2>
        <div className="why on">
          {"資料夾裡有一個 "}
          <strong>.env</strong>
          {" 檔，裡面寫著雲端服務的金鑰"}
        </div>
        <div className="bill">
          雲端帳單 · 比平常多了
          <b>NT$ 30,000 以上</b>
        </div>
      </div>
      {" "}
    </>
  )
}
