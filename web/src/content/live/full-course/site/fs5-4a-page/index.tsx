// fs5-4a-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "介紹頁三種寬度"
export { css, js }

export default function Fs54aPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="page" data-hi="none" data-w="desktop" data-ver="v1">
        {" "}
        <section data-if="v=page">
          {" "}
          <div className="chips wchips">
            <button className="chip" data-set="w=phone">手機 390</button>
            <button className="chip" data-set="w=tablet">平板 768</button>
            <button className="chip" data-set="w=desktop">桌機 1280</button>
          </div>
          {" "}
          <div className="dev">
            <div className="inner">
              <div className="nv">關於我　興趣　打招呼</div>
              <div className="ttl2">林小安</div>
              <div className="sub">喜歡烘焙的設計新手</div>
              <div className="cs">
                <div>烘焙</div>
                <div>散步</div>
                <div>做網站</div>
              </div>
            </div>
          </div>
          {" "}
          <div className="muted" data-if="ver=v1 w=phone|tablet">寬度寫死 1000，右邊被切掉</div>
          {" "}
          <div className="muted" data-if="ver=v2 w=tablet">三張卡片放不下，最右邊超出去</div>
          {" "}
          <div className="muted" data-if="ver=v3">三種寬度都正常</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=page" />
          <button data-set="w=phone" />
          <button data-set="ver=v2" />
          <button data-set="w=tablet" />
          <button data-set="ver=v3" />
          <button data-set="w=desktop" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
