// fs20-1k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "推一下標籤，網站自己更新"
export { css, js }

export default function Fs201kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="why" data-hi="none" data-r="0">
        {" "}
        <nav>
          <button type="button" data-set="v=why">手動部署</button>
          <button type="button" data-set="v=pipe">自動管線</button>
          <button type="button" data-set="v=trig">觸發條件</button>
          <button type="button" data-set="v=test">先測試</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">手動部署的一個晚上</div>
          <div className="sub">部署＝把改好的程式放到網路上，讓客人看到新版</div>
          <div className="col t">
            <div className="card s" data-k="m1">😮‍💨 改完要打一串指令，順序還不能錯……</div>
            <div className="card s bad" data-k="m2">😱 昨天太趕，忘了跑測試，結帳壞了一整晚！</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pipe">
          {" "}
          <div className="ttl">持續部署：一條自動的管線</div>
          <div className="flow">
            <div className="card s" data-k="pc">💻 你的電腦</div>
            <div className="card s" data-k="pc">⌥ GitHub</div>
            <div className="card s" data-k="ci">⚙ Actions</div>
            <div className="card s" data-k="ci">✔ 測試</div>
            <div className="card s" data-k="ci">⇪ 部署</div>
            <div className="card s" data-k="pc">🌐 網站</div>
          </div>
          <div className="card s" data-k="file">
            {"📄 "}
            <b>工作流程</b>
            ：放在專案裡的一份檔案，寫好要做哪些步驟
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=trig">
          {" "}
          <div className="ttl">什麼時候開始跑？</div>
          <div className="col t">
            <div className="card s" data-k="push">
              <span className="mono">git push main</span>
              <div className="muted">沒有標籤 → 管線不動</div>
            </div>
            <div className="card s" data-k="tag">
              <span className="mono">推送標籤 v1.2.0</span>
              <div className="muted">v 開頭的標籤 → 開始跑</div>
            </div>
            <div className="card s" data-k="rule">🏷 標籤：在某一版程式上貼一張「這版要上線」的貼紙</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=test">
          {" "}
          <div className="ttl">部署前一定先測試</div>
          <div className="col t">
            <div className="card s ok" data-k="t" data-if="r=0">✔ 測試：42 項全部通過</div>
            <div className="card s bad" data-k="t" data-if="r=1">✔ 測試：結帳金額錯誤 ✕</div>
            <div className="card s ok" data-k="d" data-if="r=0">⇪ 部署：上傳完成</div>
            <div className="card s" data-k="d" data-if="r=1">⇪ 部署：停在這裡，不往下做</div>
            <div className="card s ok" data-k="site" data-if="r=0">🌐 網站：現在 v1.2.0</div>
            <div className="card s ok" data-k="site" data-if="r=1">🌐 網站：還是上一個好的版本，照常營業</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">標籤觸發 → 測試 → 部署</div>
          <div className="col t">
            <div className="card s" data-k="a">① 推送 v 開頭的標籤才觸發</div>
            <div className="card s" data-k="b">② 先測試</div>
            <div className="card s" data-k="c">③ 全部通過才部署；測試沒過，就不部署</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">哪一次會部署？</div>
          <div className="col t">
            <div className="card s" data-k="x">① 把改到一半的程式推到 main</div>
            <div className="card s" data-k="y">② 推送標籤 v2.0.0，測試全部通過</div>
            <div className="card s" data-k="z">③ 推送標籤 v2.0.1，測試有一項失敗</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>只有 ②。① 沒有標籤不觸發；③ 測試失敗，停在部署之前</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=m1" />
          <button data-set="hi=m2" />
          <button data-set="hi=pc" />
          <button data-set="v=pipe" />
          <button data-set="hi=ci" />
          <button data-set="hi=file" />
          <button data-set="v=trig" />
          <button data-set="hi=push" />
          <button data-set="hi=rule" />
          <button data-set="hi=tag" />
          <button data-set="hi=t" />
          <button data-set="v=test" />
          <button data-set="hi=site" />
          <button data-set="r=1" />
          <button data-set="hi=d" />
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
