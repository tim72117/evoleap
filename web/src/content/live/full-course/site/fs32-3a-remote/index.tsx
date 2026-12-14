// fs32-3a-remote:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "遠端控制"
export { css, js }

export default function Fs323aRemote() {
  return (
    <>
      {" "}
      <div className="page" data-v="r" data-hi="none" data-st="wait">
        {" "}
        <section data-if="v=r">
          {" "}
          <div className="ttl">上架新菜單</div>
          {" "}
          <div className="msg" data-k="msg">已完成：加入 3 款新品、更新價格、測試 42 個全部通過；手機與桌面畫面正常</div>
          {" "}
          <div className="card" data-k="ask" data-if="st=wait">
            <b>要執行這個指令嗎？</b>
            <div className="code">npm run deploy:staging</div>
            <div className="muted">部署到「測試網站」，不是正式網站</div>
            <div className="chips" style={{ margin: "6px 0 0" }}>
              <button className="chip" data-set="st=deny">拒絕</button>
              <button className="chip" data-k="allow" data-set="st=ok">允許一次</button>
            </div>
          </div>
          {" "}
          <div className="card" data-if="st=deny">已拒絕，AI 不會部署</div>
          {" "}
          <div className="card" data-k="res" data-if="st=ok|done">✓ 已允許・部署中……</div>
          {" "}
          <div className="card" data-k="done" data-if="st=done">完成：測試網站已更新</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=r" />
          <button data-set="hi=msg" />
          <button data-set="hi=ask" />
          <button data-set="st=ok" />
          <button data-set="hi=res" />
          <button data-set="st=done" />
          <button data-set="hi=done" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
