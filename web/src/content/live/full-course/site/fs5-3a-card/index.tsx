// fs5-3a-card:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "設計稿與比對報告"
export { css, js }

export default function Fs53aCard() {
  return (
    <>
      {" "}
      <div className="page" data-v="design" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=design">設計稿</button>
          <button type="button" data-set="v=r1">第 1 輪</button>
          <button type="button" data-set="v=r2">第 2 輪</button>
          <button type="button" data-set="v=r3">第 3 輪</button>
        </nav>
        {" "}
        <section data-if="v=design">
          {" "}
          <div className="sub">design.png</div>
          <div className="nc ">
            <div className="av">安</div>
            <div>
              <div className="nm">林小安</div>
              <div className="ds">小森烘焙・週末烘焙課老師</div>
              {" "}
              <div className="tags">
                <span>司康</span>
                <span>磅蛋糕</span>
                <span>親子課</span>
              </div>
              <div className="acts">
                <span className="b1">預約課程</span>
                <span className="b2">看作品</span>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=r1">
          {" "}
          <div className="pct">差異 18.4%</div>
          <div className="nc r1">
            <div className="av">安</div>
            <div>
              <div className="nm">林小安</div>
              <div className="ds">小森烘焙・週末烘焙課老師</div>
              {" "}
              <div className="tags">
                <span>司康</span>
                <span>磅蛋糕</span>
                <span>親子課</span>
              </div>
              <div className="acts">
                <span className="b1">預約課程</span>
                <span className="b2">看作品</span>
              </div>
            </div>
          </div>
          <div className="card" data-k="d1">頭像太小、名字太大、按鈕上下排</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=r2">
          {" "}
          <div className="pct">差異 5.1%</div>
          <div className="nc r2">
            <div className="av">安</div>
            <div>
              <div className="nm">林小安</div>
              <div className="ds">小森烘焙・週末烘焙課老師</div>
              {" "}
              <div className="tags">
                <span>司康</span>
                <span>磅蛋糕</span>
                <span>親子課</span>
              </div>
              <div className="acts">
                <span className="b1">預約課程</span>
                <span className="b2">看作品</span>
              </div>
            </div>
          </div>
          <div className="card" data-k="d2">間距少了 12 px、標籤沒有底色、按鈕字偏細</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=r3">
          {" "}
          <div className="pct">差異 0.9%</div>
          <div className="nc ">
            <div className="av">安</div>
            <div>
              <div className="nm">林小安</div>
              <div className="ds">小森烘焙・週末烘焙課老師</div>
              {" "}
              <div className="tags">
                <span>司康</span>
                <span>磅蛋糕</span>
                <span>親子課</span>
              </div>
              <div className="acts">
                <span className="b1">預約課程</span>
                <span className="b2">看作品</span>
              </div>
            </div>
          </div>
          <div className="card" data-k="d3">只剩陰影深淺的小差異，可以接受</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=design" />
          <button data-set="v=r1" />
          <button data-set="hi=d1" />
          <button data-set="v=r2" />
          <button data-set="hi=d2" />
          <button data-set="v=r3" />
          <button data-set="hi=d3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
