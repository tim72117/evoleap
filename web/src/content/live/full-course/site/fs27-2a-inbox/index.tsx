// fs27-2a-inbox:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "信箱"
export { css, js }

export default function Fs272aInbox() {
  return (
    <>
      {" "}
      <div className="page" data-v="v1a" data-hi="none" data-r="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=v1a">歡迎信</button>
          <button type="button" data-set="v=v2a">提醒信</button>
        </nav>
        {" "}
        <section data-if="v=v1a">
          {" "}
          <div data-if="r=0">
            <div className="ttl">歡迎加入小森烘焙！</div>
            <div className="col">
              <div className="card ">
                {"嗨 "}
                <span className="hl" data-k="name">{"{{first_name}}"}</span>
                ，謝謝你訂閱！
              </div>
              <div className="card bad" data-k="img">圖片無法顯示</div>
              <div className="card " data-k="link">
                <button className="btn o">立即預約</button>
                {" "}
                <span className="url">→ /undefined</span>
              </div>
              <div className="card ">
                <u>退訂</u>
              </div>
            </div>
          </div>
          <div data-if="r=1">
            <div className="ttl">歡迎加入小森烘焙！</div>
            <div className="col">
              <div className="card " data-k="name">嗨 小美，謝謝你訂閱！</div>
              <div className="card good" data-k="img">剛出爐的可頌（圖片）· 第一次預約折 30 元</div>
              <div className="card good" data-k="link">
                <button className="btn o">立即預約</button>
                {" "}
                <span className="url">→ /reserve</span>
              </div>
              <div className="card ">
                <u>退訂</u>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=v2a">
          {" "}
          <div data-if="r=0">
            <div className="ttl">（提醒）你的 30 元優惠快到期了</div>
            <div className="col">
              <div className="card " data-k="name">
                {"嗨 "}
                <span className="hl">{"{{first_name}}"}</span>
                ，優惠剩 3 天囉。
              </div>
              <div className="card bad" data-k="link">
                {"立即預約 "}
                <span className="url">→ /undefined</span>
              </div>
              <div className="card ">
                <u>退訂</u>
              </div>
            </div>
          </div>
          <div data-if="r=1">
            <div className="ttl">
              <span data-if="t=0">（提醒）你的 30 元優惠快到期了</span>
              <span data-if="t=1">怕你忘記～30 元折價券還剩 3 天</span>
            </div>
            <div className="col">
              <div className="card " data-k="tone">
                嗨 小美，
                <span data-if="t=0">優惠剩 3 天囉。</span>
                <span data-if="t=1">這週末的栗子可頌剛好可以用。</span>
              </div>
              <div className="card good" data-k="link">
                {"立即預約 "}
                <span className="url">→ /reserve</span>
              </div>
              <div className="card ">
                <u>退訂</u>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=v1a" />
          <button data-set="hi=name" />
          <button data-set="hi=img" />
          <button data-set="hi=link" />
          <button data-set="v=v2a" />
          <button data-set="r=1" />
          <button data-set="hi=tone" />
          <button data-set="t=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
