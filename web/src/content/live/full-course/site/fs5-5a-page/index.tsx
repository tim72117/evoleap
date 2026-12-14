// fs5-5a-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "林小安的介紹頁"
export { css, js }

export default function Fs55aPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="page" data-hi="none" data-lg="zh">
        {" "}
        <section data-if="v=page">
          {" "}
          <div style={{ textAlign: "right" }}>
            <button className="chip" data-k="lang" data-set="lg=en" data-if="lg=zh">English</button>
            <button className="chip" data-k="lang" data-set="lg=zh" data-if="lg=en">中文</button>
          </div>
          {" "}
          <div className="card" style={{ textAlign: "center" }}>
            {" "}
            <div data-if="lg=zh">
              <div className="ttl">林小安</div>
              <div className="sub">喜歡烘焙的設計新手</div>
              <p>關於我：白天做行政工作，晚上學做網站。</p>
              <p>
                <b>打個招呼</b>
              </p>
            </div>
            {" "}
            <div data-if="lg=en">
              <div className="ttl">Lin Hsiao-an</div>
              <div className="sub">A design beginner who loves baking</div>
              <p>About me: office work by day, learning websites by night.</p>
              <p>
                <b>Say hi</b>
              </p>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=page" />
          <button data-set="lg=en" />
          <button data-set="lg=zh" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
