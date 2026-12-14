// fs26-2a-maker:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "分享圖產生器"
export { css, js }

export default function Fs262aMaker() {
  return (
    <>
      {" "}
      <div className="page" data-v="tool" data-hi="none" data-f="0" data-x="0" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=tool">產生器</button>
          <button type="button" data-set="v=out">out 資料夾</button>
        </nav>
        {" "}
        <section data-if="v=tool">
          {" "}
          <div className="ttl">分享圖產生器</div>
          <div className="row">
            <label className="f">
              標題
              <input id="title" />
            </label>
            <label className="f">
              副標
              <input id="sub" />
            </label>
            <label className="f">
              配色
              <select id="theme">
                <option value="warm">暖色</option>
                <option value="dark">深色</option>
              </select>
            </label>
          </div>
          <div className="card pv" data-k="grid">
            <div className="row" style={{ margin: "0", alignItems: "flex-end" }}>
              <div className="shape f45">
                <span data-if="f=1">
                  秋季栗子可頌開賣
                  <br />
                  <i>週六起 · 限量</i>
                </span>
                <span data-if="f=0">
                  標題
                  <br />
                  <i>副標</i>
                </span>
              </div>
              <div className="shape f916">
                <span data-if="f=1">
                  秋季栗子可頌開賣
                  <br />
                  <i>週六起 · 限量</i>
                </span>
                <span data-if="f=0">
                  標題
                  <br />
                  <i>副標</i>
                </span>
              </div>
              <div className="shape f191">
                <span data-if="f=1">
                  秋季栗子可頌開賣
                  <br />
                  <i>週六起 · 限量</i>
                </span>
                <span data-if="f=0">
                  標題
                  <br />
                  <i>副標</i>
                </span>
              </div>
              <div className="shape f11">
                <span data-if="f=1">
                  秋季栗子可頌開賣
                  <br />
                  <i>週六起 · 限量</i>
                </span>
                <span data-if="f=0">
                  標題
                  <br />
                  <i>副標</i>
                </span>
              </div>
            </div>
            <div className="muted">4:5　9:16　1.91:1　1:1</div>
          </div>
          <div className="row" style={{ marginTop: "8px" }}>
            <button className="btn o" data-set="x=1">輸出 4 張圖</button>
            <span className="tag g" data-if="x=1">已輸出到 out/</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=out">
          {" "}
          <div className="ttl">out/</div>
          <div className="col">
            <div className="card " data-k="p1" data-if="n=1|2|3|4">post-4x5.png　1080×1350</div>
            <div className="card " data-k="p2" data-if="n=2|3|4">story-9x16.png　1080×1920</div>
            <div className="card " data-k="p3" data-if="n=3|4">link-1200x630.png　1200×630</div>
            <div className="card " data-k="p4" data-if="n=4">square-1x1.png　1080×1080</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=tool" />
          <button data-set="f=1" />
          <button data-set="hi=grid" />
          <button data-set="x=1" />
          <button data-set="v=out" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
