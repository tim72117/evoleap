// fs26-2k-sizes:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "各平台版本"
export { css, js }

export default function Fs262kSizes() {
  return (
    <>
      {" "}
      <div className="page" data-v="crop" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=crop">一張圖</button>
          <button type="button" data-set="v=ig">貼文</button>
          <button type="button" data-set="v=story">限時動態</button>
          <button type="button" data-set="v=link">連結卡</button>
          <button type="button" data-set="v=text">文字社群</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=crop">
          {" "}
          <div className="ttl">一張圖貼到底會怎樣</div>
          <div className="col">
            <div className="card bad" data-k="c1">這裡：頭被裁掉</div>
            <div className="card bad" data-k="c2">那裡：兩邊留一大片空白</div>
            <div className="card " data-k="ratio">
              <b>比例 = 寬 : 高</b>
              <div className="muted">1:1 正方形 · 4:5 直的 · 9:16 手機全螢幕 · 1.91:1 寬的</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ig">
          {" "}
          <div className="ttl">圖片社群貼文</div>
          <div className="col">
            <div className="card " data-k="size">
              <div className="row">
                <div className="shape f45">
                  秋季限定
                  <br />
                  栗子可頌
                </div>
                <div style={{ flex: "1", minWidth: "150px" }}>
                  <span className="tag">照片是主角</span>
                  <div>
                    <b>尺寸</b>
                    {"　1080 × 1350（4:5 直式）"}
                  </div>
                </div>
              </div>
            </div>
            <div className="card " data-k="tone">
              <b>語氣</b>
              {"　文字短、加幾個 hashtag"}
            </div>
            <div className="card " data-k="when">
              <b>時段</b>
              {"　午休 12 點、晚上 8–10 點"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=story">
          {" "}
          <div className="ttl">限時動態／短影音</div>
          <div className="col">
            <div className="card " data-k="size">
              <div className="row">
                <div className="shape f916">
                  秋季限定
                  <br />
                  栗子可頌
                </div>
                <div style={{ flex: "1", minWidth: "150px" }}>
                  <span className="tag">上下要留空</span>
                  <div>
                    <b>尺寸</b>
                    {"　1080 × 1920（9:16 全螢幕）"}
                  </div>
                </div>
              </div>
            </div>
            <div className="card " data-k="tone">
              <b>語氣</b>
              {"　像跟朋友說話"}
            </div>
            <div className="card " data-k="when">
              <b>時段</b>
              {"　通勤 8 點、睡前 10 點"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=link">
          {" "}
          <div className="ttl">貼連結時的卡片</div>
          <div className="col">
            <div className="card " data-k="size">
              <div className="row">
                <div className="shape f191">
                  秋季限定
                  <br />
                  栗子可頌
                </div>
                <div style={{ flex: "1", minWidth: "150px" }}>
                  <span className="tag">上一單元的分享圖</span>
                  <div>
                    <b>尺寸</b>
                    {"　1200 × 630（1.91:1 橫式）"}
                  </div>
                </div>
              </div>
            </div>
            <div className="card " data-k="tone">
              <b>語氣</b>
              {"　標題說清楚是什麼"}
            </div>
            <div className="card " data-k="when">
              <b>時段</b>
              {"　平日上午"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=text">
          {" "}
          <div className="ttl">文字為主的社群</div>
          <div className="col">
            <div className="card " data-k="story">「今年的栗子特別甜，我們試了 11 次，才找到不會讓可頌變軟的比例。週六開賣，每天 40 個。」</div>
            <div className="card " data-k="size">
              <b>尺寸</b>
              {"　文字為主，圖可有可無"}
            </div>
            <div className="card " data-k="when">
              <b>語氣</b>
              {"　說故事、說觀點　"}
              <b>時段</b>
              {"　晚上"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一則消息，不要一張圖用到底</div>
          <div className="col">
            <div className="card " data-k="e1">4:5 貼文 · 9:16 動態 · 1.91:1 連結卡</div>
            <div className="card " data-k="e2">語氣跟著平台換</div>
            <div className="card " data-k="e3">時段看你的客人</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">要做一則限時動態，標題放在哪裡最安全？</div>
          <div className="col">
            <div className="card " data-k="o0">最上面</div>
            <div className="card " data-k="o1">畫面中間</div>
            <div className="card " data-k="o2">最下面</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=c1" />
          <button data-set="hi=ratio" />
          <button data-set="v=ig" />
          <button data-set="hi=size" />
          <button data-set="v=story" />
          <button data-set="hi=tone" />
          <button data-set="v=link" />
          <button data-set="v=text" />
          <button data-set="hi=story" />
          <button data-set="hi=when" />
          <button data-set="v=end" />
          <button data-set="hi=e1" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
