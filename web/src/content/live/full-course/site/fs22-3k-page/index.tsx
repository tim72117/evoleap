// fs22-3k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "套件要更新，又怕一更新就壞"
export { css, js }

export default function Fs223kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="pkg" data-hi="none" data-p="1" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=pkg">套件</button>
          <button type="button" data-set="v=why">為什麼</button>
          <button type="button" data-set="v=list">PR</button>
          <button type="button" data-set="v=major">主版號</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">判斷看看</button>
        </nav>
        {" "}
        <section data-if="v=pkg">
          {" "}
          <div className="ttl">套件寫在 package.json</div>
          <div className="code" data-k="code">{"\"dependencies\": {\n  \"react\": \"^18.3.1\",\n  \"react-router\": \"^7.1.0\" },\n\"devDependencies\": {\n  \"vite\": \"^6.2.0\",\n  \"tailwindcss\": \"^3.4.0\" },"}</div>
          <div className="code" data-k="node" style={{ marginTop: "6px" }}>{"\"engines\": { \"node\": \"20\" }"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">你的網站站在很多套件上</div>
          <div className="col t">
            <div className="card s" data-k="site">🌐 你的網站</div>
            <div className="card s" data-k="vite">react・vite・tailwindcss</div>
            <div className="card s" data-k="b" data-if="x=0">esbuild・小套件 path-x …（常有好幾百個）</div>
            <div className="card s bad" data-k="b" data-if="x=1">小套件 path-x v1.0.2：有安全漏洞</div>
            <div className="card s" data-k="old">不更新：漏洞留著、越積越多，一次更新越難</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">這週的 Pull Request</div>
          <div className="col t" data-k="list">
            <button className="chip" data-k="pr-1" data-set="p=1" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ✅ 更新 vite 6.2.0 → 6.2.4
              <div className="muted">#51・修訂號</div>
            </button>
            <button className="chip" data-k="pr-2" data-set="p=2" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ✅ 更新 react-router 7.1 → 7.3
              <div className="muted">#52・次版號</div>
            </button>
            <button className="chip" data-k="pr-3" data-set="p=3" style={{ textAlign: "left", width: "100%", borderRadius: "10px", padding: "4px 10px" }}>
              ❌ 更新 tailwindcss 3.4 → 4.0
              <div className="muted">#53・主版號</div>
            </button>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card s" data-k="notes1" data-if="p=1">
            <b>更新說明</b>
            ：安全性修正：開發伺服器可能讀到專案外的檔案
          </div>
          <div style={{ height: "6px" }} />
          <div className="card s ok" data-k="checks1" data-if="p=1">
            <b>檢查</b>
            ：✓ test 42 項通過　✓ build 成功
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=major">
          {" "}
          <div className="ttl">更新 tailwindcss 3.4 → 4.0</div>
          <div className="sub">#53・主版號</div>
          <div className="col t">
            <div className="card s" data-k="notes3">
              <b>更新說明</b>
              <br />
              ⚠ 破壞性變更：設定改寫在 CSS 裡，tailwind.config.js 不再使用
              <br />
              ⚠ 破壞性變更：部分 class 名稱改名
            </div>
            <div className="card s bad" data-k="checks3">
              <b>檢查</b>
              <br />
              ✓ test 42 項通過
              <br />
              ✕ build 找不到設定 tailwind.config.js
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">小步、常常、看說明、跑測試</div>
          <div className="col t">
            <div className="card s" data-k="a">修訂號：檢查過就合併</div>
            <div className="card s" data-k="b">主版號：讀破壞性變更，改好再合併</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">react-router 7.1 → 7.3</div>
          <div className="col t">
            <div className="card s" data-k="x">更新說明：新增「預先載入頁面」</div>
            <div className="card s" data-k="y">測試全部通過</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>可以合併。合併後在測試環境點一下主要頁面更安心</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=code" />
          <button data-set="hi=node" />
          <button data-set="hi=vite" />
          <button data-set="v=why" />
          <button data-set="hi=b" />
          <button data-set="x=1" />
          <button data-set="hi=site" />
          <button data-set="hi=old" />
          <button data-set="v=list" />
          <button data-set="hi=list" />
          <button data-set="hi=notes1" />
          <button data-set="hi=checks1" />
          <button data-set="v=major" />
          <button data-set="hi=notes3" />
          <button data-set="hi=checks3" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
