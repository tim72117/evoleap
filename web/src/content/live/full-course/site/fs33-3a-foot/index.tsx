// fs33-3a-foot:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "頁尾"
export { css, js }

export default function Fs333aFoot() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="ttl">小森烘焙 頁尾</div>
          {" "}
          <div className="card" data-k="foot">
            <div data-if="n=1">營業時間：週二至週日 10:00–19:00（週一公休）</div>
            © 小森烘焙
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=foot" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
