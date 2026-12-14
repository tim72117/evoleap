// sw133-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "結業路線圖"
export { css, js }

export default function Sw133Map() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">結業路線圖</div>
          <button className="btn" id="next">下一步</button>
        </div>
        {" "}
        <div className="row">
          <div id="m1" className="node " data-sub="" data-cls="1:ok:收到了">
            新需求訊息
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m2" className="node " data-sub="" data-cls="1:on:下一站;2:ok:完成">
            套用範本
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m3" className="node " data-sub="" data-cls="2:ok:老闆回了">
            澄清問題
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m4" className="node " data-sub="" data-cls="2:on:下一站;3:ok:完成">
            依回覆更新
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m5" className="node " data-sub="" data-cls="3:ok:完成">
            排序定第一版
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m6" className="node " data-sub="" data-cls="3:ok:完成">
            試算表
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m7" className="node " data-sub="" data-cls="3:warn:交出去之前;4:ok:完成">
            最後檢查
            <small />
          </div>
          <span className="arr">→</span>
          <div id="m8" className="node " data-sub="" data-cls="4:on:最後一站;5:ok:完成">
            手動步驟
            <small />
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
