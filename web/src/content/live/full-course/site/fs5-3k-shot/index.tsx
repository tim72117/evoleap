// fs5-3k-shot:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一張截圖，勝過一百句形容詞"
export { css, js }

export default function Fs53kShot() {
  return (
    <>
      {" "}
      <div className="page" data-v="talk" data-hi="none" data-n="1" data-g="no" data-sp="no">
        {" "}
        <nav>
          <button type="button" data-set="v=talk">傳話</button>
          <button type="button" data-set="v=got">AI 做的</button>
          <button type="button" data-set="v=design">設計稿</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=talk">
          {" "}
          <div className="ttl">傳話遊戲</div>
          {" "}
          <div className="msg">
            <b>小美（設計師）</b>
            <br />
            左邊放頭像，右邊是名字，名字大一點。下面有標籤和兩個按鈕，整體要有呼吸感。
          </div>
          {" "}
          <div className="msg" data-if="n=2">
            <b>小美</b>
            <br />
            嗯……不是這樣耶。
          </div>
          {" "}
          <div className="card" data-k="guess" data-if="g=yes">
            「大一點」是多大？36？48？
            <br />
            「呼吸感」是留 16 還是 40 像素？
            <br />
            顏色沒說，AI 就用它常用的藍色。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=got">
          {" "}
          <div className="sub">照那段話做出來的</div>
          <div className="nc bad">
            <div className="av">安</div>
            <div className="tx">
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
        <section data-if="v=design">
          {" "}
          <div className="sub">小美的設計稿</div>
          <div className="nc good">
            <div className="av">安</div>
            <div className="tx">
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
          <div className="col spec" data-if="sp=yes">
            {" "}
            <div className="card" data-k="layout">
              <b>版面</b>
              ：頭像在左、文字在右、按鈕在名字下面
            </div>
            {" "}
            <div className="card" data-k="gap">
              <b>間距</b>
              ：頭像和文字 32 px、卡片內距 40 px
            </div>
            {" "}
            <div className="card" data-k="font">
              <b>字級</b>
              ：名字 36 px 粗體、說明 18 px 灰色
            </div>
            {" "}
            <div className="card" data-k="comp">
              <b>元件</b>
              ：按鈕高 48、圓角 12、左右並排
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">能給圖就給圖</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="four">描述畫面四個詞：版面、間距、字級、元件</div>
            {" "}
            <div className="card" data-k="img">設計稿或截圖：幾十個細節一次給清楚</div>
            {" "}
            <div className="card" data-k="text">文字補數字，和圖上看不出來的事</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=got" />
          <button data-set="v=talk" />
          <button data-set="n=2" />
          <button data-set="g=yes" />
          <button data-set="hi=guess" />
          <button data-set="v=design" />
          <button data-set="sp=yes" />
          <button data-set="hi=layout" />
          <button data-set="hi=gap" />
          <button data-set="hi=font" />
          <button data-set="hi=comp" />
          <button data-set="v=end" />
          <button data-set="hi=img" />
          <button data-set="hi=text" />
          <button data-set="hi=four" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
