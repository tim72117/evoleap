// fs25-4a-dns:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網域管理"
export { css, js }

export default function Fs254aDns() {
  return (
    <>
      {" "}
      <div className="page" data-v="d" data-hi="none" data-o="0">
        {" "}
        <section data-if="v=d">
          {" "}
          <div className="sub">網域管理 · komori-bakery.example · DNS 紀錄</div>
          {" "}
          <div className="row mono">
            <span>A　@</span>
            <span>203.0.113.24</span>
          </div>
          <div className="row mono">
            <span>CNAME　www</span>
            <span>komori-bakery.example</span>
          </div>
          {" "}
          <div className="row mono" id="new" data-k="new" data-if="o=1">
            <span>TXT　@</span>
            <span>site-verification=…</span>
          </div>
          {" "}
          <div className="card mt">
            <b>新增紀錄</b>
            <label>
              {"類型 "}
              <input id="type" />
            </label>
            <label>
              {"名稱 "}
              <input id="name" />
            </label>
            <label>
              {"內容 "}
              <input id="value" />
            </label>
            {" "}
            <button className="btn mt" id="save" data-set="o=1">儲存</button>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=d" />
          <button data-set="hi=new" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
