// sw74-before:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "shop/src"
export { css }

export default function Sw74Before() {
  return (
    <>
      {" "}
      <div className="head">shop / src</div>
      {" "}
      <div className="main">
        <div className="box">
          <div className="f ">
            <span>app.ts</span>
            <small>820 行</small>
          </div>
          <div className="f ">
            <span>app.test.ts</span>
            <small>測試</small>
          </div>
        </div>
        <div className="box">
          <div className="cap">app.ts（全部擠在一起）</div>
          <pre>{"// 商品資料\nconst products = [ … ]\n// 購物車\nfunction addToCart(p) { … }\n// 金額格式\nfunction formatPrice(n) { … }\n// 畫面更新\nfunction renderCart() { … }\n// …一路寫到第 820 行"}</pre>
        </div>
      </div>
      {" "}
    </>
  )
}
