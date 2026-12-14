// fs32-1a-main:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "菜單頁"
export { css, js }

export default function Fs321aMain() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="ttl">小森烘焙 菜單</div>
          {" "}
          <div className="col">
            <div className="card">伯爵茶蛋糕　NT$ 680</div>
            {" "}
            <div className="card" data-k="new" data-if="n=1">檸檬塔 120　肉桂捲 85　抹茶司康 70</div>
            {" "}
            <div className="card" data-k="foot" data-if="n=0">頁尾：02-2222-0000・9:00–17:00</div>
            {" "}
            <div className="card" data-k="foot" data-if="n=1">頁尾：02-2345-6789・8:00–18:00</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=new" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
