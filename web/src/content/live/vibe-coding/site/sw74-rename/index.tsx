// sw74-rename:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "shop/src"
export { css }

export default function Sw74Rename() {
  return (
    <>
      {" "}
      <div className="head">shop / src</div>
      {" "}
      <div className="main">
        <div className="box">
          <div className="f ">
            <span>app.ts</span>
            <small>38 行</small>
          </div>
          <div className="f ">
            <span>app.test.ts</span>
            <small>測試</small>
          </div>
          <div className="f bad">
            <span>types.ts</span>
            <small>型別</small>
          </div>
          <div className="f ">
            <span>product.ts</span>
            <small>商品資料</small>
          </div>
          <div className="f ">
            <span>cart.ts</span>
            <small>購物車</small>
          </div>
          <div className="f ">
            <span>format.ts</span>
            <small>金額格式</small>
          </div>
          <div className="f ">
            <span>ui.ts</span>
            <small>畫面更新</small>
          </div>
        </div>
        <div className="box">
          <div className="cap">types.ts（你改了一個欄位名稱）</div>
          <pre>
            {"export type Product = {\n  name: string\n"}
            <span className="hl">{"  unitPrice: number   // 原本是 price"}</span>
            {"}"}
          </pre>
        </div>
      </div>
      {" "}
    </>
  )
}
