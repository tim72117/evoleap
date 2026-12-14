// fs22-3a-pr:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Pull requests・komori/shop"
export { css, js }

export default function Fs223aPr() {
  return (
    <>
      {" "}
      <div className="page" data-v="list" data-hi="none" data-p="1">
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">komori / shop</div>
          <div className="col t">
            <button className="chip" data-set="p=1" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ✅ 更新 vite 6.2.0 → 6.2.4
              <div className="muted">#51・修訂號</div>
            </button>
            <button className="chip" data-set="p=2" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ✅ 更新 react-router 7.1 → 7.3
              <div className="muted">#52・次版號</div>
            </button>
            <button className="chip" data-set="p=3" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ❌ 更新 tailwindcss 3.4 → 4.0
              <div className="muted">#53・主版號</div>
            </button>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card s ok" data-k="n1" data-if="p=1">
            <b>更新說明</b>
            ：安全性修正
            <br />
            ✓ test 42 項通過　✓ build 成功
          </div>
          <div className="card s ok" data-k="n2" data-if="p=2">
            <b>更新說明</b>
            ：新增功能
            <br />
            ✓ test 通過　✓ build 成功
          </div>
          <div className="card s bad" data-k="checks3" data-if="p=3">
            <b>檢查</b>
            {"　✓ test 42 項通過"}
            <br />
            ✕ build　找不到設定 tailwind.config.js
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=list" />
          <button data-set="p=3" />
          <button data-set="hi=checks3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
