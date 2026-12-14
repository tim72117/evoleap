// fs15-2a-triage:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "漏洞判斷表"
export { css, js }

export default function Fs152aTriage() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-a="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="ttl">npm audit 結果與 AI 的判斷</div>
          <div className="col">
            <div className="card row" data-k="r1">
              <b>tiny-buffer</b>
              {" "}
              <span className="tag r">高</span>
              {" "}
              <span className="muted">正式網站 · 有：處理上傳照片</span>
              <div>
                馬上升級 image-tools 4.3
                <span className="res" data-if="a=1">{"　✓ 已修補"}</span>
              </div>
            </div>
            <div className="card row" data-k="r2">
              <b>upload-kit</b>
              {" "}
              <span className="tag r">嚴重</span>
              {" "}
              <span className="muted">正式網站 · 有：上傳檔案</span>
              <div>
                馬上升級 2.0（大版本）
                <span className="res" data-if="a=1">{"　✓ 測試通過"}</span>
              </div>
            </div>
            <div className="card row" data-k="r3">
              <b>vite-plugin-x</b>
              {" "}
              <span className="tag y">中</span>
              {" "}
              <span className="muted">只在開發時 · 不會跑在正式網站</span>
              <div>
                排進下週
                <span className="res" data-if="a=1">{"　已記錄"}</span>
              </div>
            </div>
            <div className="card row" data-k="r4">
              <b>punycode</b>
              {" "}
              <span className="tag g">低</span>
              {" "}
              <span className="muted">沒直接使用 · 沒有</span>
              <div>
                下次例行升級
                <span className="res" data-if="a=1">{"　已記錄"}</span>
              </div>
            </div>
          </div>
          <div className="card" data-k="sum" data-if="a=1">升級後：嚴重 0 · 高 0 · 中 1 · 低 1</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=r1" />
          <button data-set="hi=r2" />
          <button data-set="a=1" />
          <button data-set="hi=sum" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
