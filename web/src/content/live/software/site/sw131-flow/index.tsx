// sw131-flow:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "前面幾課走過的流程"
export { css, js }

export default function Sw131Flow() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          <div className="ttl">前面幾課走過的流程</div>
          <button className="btn" id="next">下一步</button>
        </div>
        {" "}
        <div className="row">
          <div id="msg" className="node " data-sub="" data-cls="1:on;2:ok:每次都一樣">
            訊息
            <small />
          </div>
          <span className="arr">→</span>
          <div id="list" className="node " data-sub="" data-cls="1:on;2:ok:每次都一樣">
            需求清單
            <small />
          </div>
          <span className="arr">→</span>
          <div id="nt" className="node " data-sub="" data-cls="1:on;2:dim:有才加">
            加入會議筆記
            <small />
          </div>
          <span className="arr">→</span>
          <div id="ask" className="node " data-sub="" data-cls="1:on;2:warn:要人決定">
            澄清問題
            <small />
          </div>
          <span className="arr">→</span>
          <div id="items" className="node " data-sub="" data-cls="1:on;2:ok:每次都一樣">
            工作項目
            <small />
          </div>
          <span className="arr">→</span>
          <div id="sort" className="node " data-sub="" data-cls="1:on;2:on:看情況">
            拆分排序
            <small />
          </div>
          <span className="arr">→</span>
          <div id="sh" className="node " data-sub="" data-cls="1:on;2:ok:很機械">
            試算表
            <small />
          </div>
        </div>
        <div id="seg" data-show="3">
          <div className="cap">先固定這一段</div>
          <div className="row">
            <div id="s1" className="node " data-sub="" data-cls="3:ok">
              訊息
              <small />
            </div>
            <span className="arr">→</span>
            <div id="s2" className="node " data-sub="" data-cls="3:ok">
              需求清單
              <small />
            </div>
            <span className="arr">→</span>
            <div id="s3" className="node " data-sub="" data-cls="3:ok">
              工作項目
              <small />
            </div>
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
