// fs24-3a-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "專案資料夾"
export { css, js }

export default function Fs243aFiles() {
  return (
    <>
      {" "}
      <div className="page" data-v="inbox" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=inbox">inbox</button>
          <button type="button" data-set="v=drafts">drafts</button>
        </nav>
        {" "}
        <section data-if="v=inbox">
          {" "}
          <div className="sub mono">shop/inbox（個資已拿掉）</div>
          <div className="row">
            <span className="mono">📄 2026-10-01 陳.txt</span>
          </div>
          <div className="row">
            <span className="mono">📄 2026-10-01 黃.txt</span>
          </div>
          <div className="row">
            <span className="mono">📄 2026-10-02 林.txt</span>
          </div>
          <div className="row">
            <span className="mono">📄 2026-10-03 張.txt</span>
          </div>
          <div className="row">
            <span className="mono">📄 2026-10-04 吳.txt</span>
          </div>
          <div className="row">
            <span className="mono">📄 …其他 37 封</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=drafts">
          {" "}
          <div className="sub mono">shop/drafts/2026-11-08 吳.txt</div>
          {" "}
          <div className="card" data-k="draft">
            吳小姐您好，謝謝您的來信！
            <br />
            下午五點可以取貨喔，我們營業到 19:00。
            <br />
            如果會晚到，回覆這封信告訴我們，我們會幫您留著。
            <br />
            小森烘焙 客服 小林
          </div>
          {" "}
          <div className="card mt" data-k="you">自己來：每封讀過、確認符合對方的情況，再自己按送出</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=inbox" />
          <button data-set="v=drafts" />
          <button data-set="hi=draft" />
          <button data-set="hi=you" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
