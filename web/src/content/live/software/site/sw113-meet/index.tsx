// sw113-meet:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "討論會議 11/6"
export { css, js }

export default function Sw113Meet() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">討論會議 11/6</div>
          <button className="btn" id="next">看下一句</button>
        </div>
        {" "}
        <div className="msgs">
          <div className="m" id="m1" data-show="1">
            <b className="who">老闆A</b>
            蛋糕要提前 2 天訂，麵包前一天就可以。
          </div>
          <div className="m" id="m2" data-show="2">
            <b className="who">店員B</b>
            後台想用平板看，每天早上看今天要取貨的，最好能印出來。
          </div>
          <div className="m" id="m3" data-show="3">
            <b className="who">老闆A</b>
            生日蛋糕平日 8 個、週末 12 個。週日傍晚不營業。
          </div>
          <div className="m" id="m4" data-show="4">
            <b className="who">工程師C</b>
            要不要讓客人取消訂單？
          </div>
          <div className="m" id="m5" data-show="5">
            <b className="who">老闆A</b>
            可以，但要在取貨前一天中午前。
          </div>
          <div className="m" id="m6" data-show="6">
            <b className="who">工程師C</b>
            通知要用簡訊還是 LINE？
          </div>
          <div className="m" id="m7" data-show="7">
            <b className="who">店員B</b>
            嗯……這個還沒決定。
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
