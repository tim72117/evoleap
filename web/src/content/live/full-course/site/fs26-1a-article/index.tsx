// fs26-1a-article:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "可頌推薦文章"
export { css, js }

export default function Fs261aArticle() {
  return (
    <>
      {" "}
      <div className="page" data-v="doc" data-hi="none" data-w="0" data-t="0">
        {" "}
        <section data-if="v=doc">
          {" "}
          <div className="muted url">blog/croissant-taichung.md</div>
          <div className="ttl">台中可頌推薦：5 家比較，怎麼挑不踩雷</div>
          <div className="col">
            <div className="card " data-k="lead">
              <span data-if="t=0">先說結論：想吃酥脆選 A、想吃奶油香選 B……</span>
              <span data-if="t=1|2">先說結論：挑可頌看三件事——層次、奶油、出爐時間。</span>
            </div>
            <div className="card " data-k="tbl">
              <b>比較表</b>
              {"　店名 · 口感 · 價格"}
            </div>
            <div className="card " data-k="me">
              <b>我自己怎麼挑</b>
              <div data-if="w=0" className="muted">（這一段是空的，等你寫）</div>
              <div data-if="w=1 t=0|2">
                我當了八年麵包師，挑可頌只看一件事：撕開時聽不聽得到聲音。
                <br />
                剛出爐 30 分鐘內最好吃，所以我會先打電話問出爐時間。
              </div>
              <div data-if="w=1 t=1" className="hl">身為擁有八年經驗的專業烘焙師，我認為可頌的酥脆程度是最重要的指標。</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=doc" />
          <button data-set="hi=me" />
          <button data-set="w=1" />
          <button data-set="t=1" />
          <button data-set="t=2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
