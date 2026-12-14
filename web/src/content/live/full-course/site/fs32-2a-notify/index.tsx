// fs32-2a-notify:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "通知"
export { css, js }

export default function Fs322aNotify() {
  return (
    <>
      {" "}
      <div className="page" data-v="n" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=n">
          {" "}
          <div className="ttl">手機通知</div>
          {" "}
          <div className="card muted" data-if="n=0">還沒有通知</div>
          {" "}
          <div className="msg" data-k="msg" data-if="n=1">
            <b>Claude</b>
            <br />
            背景工作 bg-1 完成：測試 46/46 通過，已部署到測試網站
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=n" />
          <button data-set="n=1" />
          <button data-set="hi=msg" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
