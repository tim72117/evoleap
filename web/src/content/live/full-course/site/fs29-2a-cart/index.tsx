// fs29-2a-cart:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "購物車"
export { css, js }

export default function Fs292aCart() {
  return (
    <>
      {" "}
      <div className="page" data-v="bad" data-hi="none" data-ok="0">
        {" "}
        <section data-if="v=bad">
          {" "}
          <div data-if="ok=0">
            <div className="ttl">小森烘焙 購物車</div>
            <div className="col">
              <div className="card " data-k="items">
                伯爵茶蛋糕 × 2　900
                <br />
                原味司康 × 6　300
                <br />
                <b>小計 1200</b>
              </div>
              <div className="card bad" data-k="ship">
                {"運費 "}
                <b>60</b>
                {"　合計 "}
                <b>1260</b>
                {" 元"}
              </div>
              <div className="card " data-k="note">滿 1000 元應該免運，怎麼還收 60？</div>
            </div>
          </div>
          <div data-if="ok=1">
            <div className="ttl">小森烘焙 購物車</div>
            <div className="col">
              <div className="card " data-k="items">
                伯爵茶蛋糕 × 2　900
                <br />
                原味司康 × 6　300
                <br />
                <b>小計 1200</b>
              </div>
              <div className="card good" data-k="ship">
                {"運費 "}
                <b>0</b>
                {"　合計 "}
                <b>1200</b>
                {" 元"}
              </div>
              <div className="card " data-k="note">滿 1000 元，免運費</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=bad" />
          <button data-set="hi=ship" />
          <button data-set="ok=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
