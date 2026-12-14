// fs14-1a-code:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "src/cart/total.js"
export { css, js }

export default function Fs141aCode() {
  return (
    <>
      {" "}
      <div className="page" data-v="code" data-hi="none">
        {" "}
        <section data-if="v=code">
          {" "}
          <div className="sub">shop / src/cart/total.js</div>
          <div className="code src">
            <div className="ln">
              <i>1</i>
              {"export function cartTotal(cart) {"}
            </div>
            <div className="ln">
              <i>2</i>
              {"  return cart.items"}
            </div>
            <div className="ln">
              <i>3</i>
              {"    .map(itemTotal)"}
            </div>
            <div className="ln">
              <i>4</i>
              {"    .reduce((a, b) => a + b, 0)"}
            </div>
            <div className="ln">
              <i>5</i>
              {"}"}
            </div>
            <div className="ln">
              <i>6</i>
              {" "}
            </div>
            <div className="ln">
              <i>7</i>
              {"function itemTotal(item) {"}
            </div>
            <div className="ln" data-k="l8">
              <i>8</i>
              {"  const product = catalog.find(item.productId)"}
            </div>
            <div className="ln">
              <i>9</i>
              {"  // 依數量與會員等級計算小計"}
            </div>
            <div className="ln">
              <i>10</i>
              {"  const qty = item.qty"}
            </div>
            <div className="ln">
              <i>11</i>
              {"  const rate = item.vip ? 0.9 : 1"}
            </div>
            <div className="ln" data-k="l12">
              <i>12</i>
              {"  return Math.round(product.price * qty * rate)"}
            </div>
            <div className="ln">
              <i>13</i>
              {"}"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=l12" />
          <button data-set="hi=l8" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
