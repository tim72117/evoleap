// fs8-4k-env:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一份程式，兩套設定"
export { css, js }

export default function Fs84kEnv() {
  return (
    <>
      {" "}
      <div className="page" data-v="story" data-hi="none" data-s="0" data-e="0" data-bad="no">
        {" "}
        <nav>
          <button type="button" data-set="v=story">帳單</button>
          <button type="button" data-set="v=two">兩個地方</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=story">
          {" "}
          <div className="ttl">一張嚇人的帳單</div>
          <div className="line " data-k="s1" data-if="s=1|2">
            <span className="who">小安</span>
            我把天氣服務的金鑰直接寫在程式裡，推上 GitHub……
          </div>
          <div className="line bad" data-k="s2" data-if="s=2">
            <span className="who">小安</span>
            隔天收到一封信：你的額度用完了，帳單好幾千塊。
          </div>
          <div className="card" data-k="why" data-if="s=2">網路上有程式專門在搜公開的金鑰，幾分鐘內就會被拿去用</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">同一份程式，跑在兩個地方</div>
          <div className="card" data-k="code" style={{ textAlign: "center", marginBottom: "8px" }}>
            <b>程式碼</b>
            （放在 GitHub）
            <div className="muted">只寫「去讀設定」，不寫真正的值</div>
          </div>
          <div className="pair">
            <div className="card" data-k="local">
              <b>本機</b>
              <div className="muted">你的電腦</div>
              <div data-if="e=1|2" data-k="envl">
                <span className="tag">.env</span>
                {" 測試庫、測試金鑰"}
              </div>
            </div>
            <div className="card" data-k="prod">
              <b>正式環境</b>
              <div className="muted">客人用的網站</div>
              <div data-if="e=2" data-k="envp">
                <span className="tag g">雲端設定區</span>
                {" 正式庫、正式金鑰"}
              </div>
            </div>
          </div>
          <div className="line bad" data-k="bad" data-if="bad=yes" style={{ marginTop: "8px" }}>金鑰寫死在程式裡：程式碼放到哪，金鑰就跟到哪，陌生人一搜就複製走</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">程式只有一份，設定每個環境各一套</div>
            <div className="card" data-k="b">環境變數；本機用 .env，不上傳</div>
            <div className="card" data-k="c">.env.example 只有名稱，給別人看</div>
            <div className="card" data-k="d">正式環境的設定存在雲端</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">想請 AI 看設定有沒有寫對</div>
          <div className="sub">該把哪個檔案給它？</div>
          <div className="pair">
            <div className="card" data-k="real">
              <b>.env</b>
              <div className="mono">WEATHER_API_KEY=wx_test_…</div>
              <div className="muted">真的值</div>
            </div>
            <div className="card" data-k="ex">
              <b>.env.example</b>
              <div className="mono">WEATHER_API_KEY=</div>
              <div className="muted">只有名稱</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="s=1" />
          <button data-set="hi=s1" />
          <button data-set="s=2" />
          <button data-set="hi=s2" />
          <button data-set="hi=why" />
          <button data-set="v=two" />
          <button data-set="hi=code" />
          <button data-set="e=1" />
          <button data-set="hi=envl" />
          <button data-set="hi=local" />
          <button data-set="e=2" />
          <button data-set="hi=envp" />
          <button data-set="bad=yes" />
          <button data-set="hi=bad" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=d" />
          <button data-set="v=q" />
          <button data-set="hi=real" />
          <button data-set="hi=ex" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
