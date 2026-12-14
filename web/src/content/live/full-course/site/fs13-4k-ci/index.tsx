// fs13-4k-ci:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "CI 是什麼"
export { css, js }

export default function Fs134kCi() {
  return (
    <>
      {" "}
      <div className="page" data-v="forget" data-hi="none" data-n="0" data-r="ok">
        {" "}
        <nav>
          <button type="button" data-set="v=forget">還是會忘</button>
          <button type="button" data-set="v=flow">機器人</button>
          <button type="button" data-set="v=mark">通過與失敗</button>
          <button type="button" data-set="v=file">設定檔</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=forget">
          {" "}
          <div className="ttl">有測試，還是會忘</div>
          {" "}
          <div className="col">
            <div className="card" data-k="rush">趕時間的那一次，最容易忘了跑</div>
            <div className="card" data-k="xray">像機場安檢：每件行李都自動過 X 光</div>
            <div className="card" data-k="ci">
              <b>CI</b>
              （持續整合）：每次推上去的程式，都自動跑一遍測試
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">推上去以後</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="me">
              <b>你的電腦</b>
              <span>git push</span>
            </div>
            <div className="card node" data-k="gh">
              <b>GitHub</b>
              <span>放程式碼的地方</span>
            </div>
            <div className="card node" data-k="bot">
              <b>CI 機器人</b>
              <span>一台全新的電腦</span>
            </div>
          </div>
          {" "}
          <div data-if="n=1|2|3">
            <div className="ln " data-k="n1">
              <i>你 → GitHub</i>
              <span className="mono">git push</span>
              {" 推上去"}
            </div>
          </div>
          <div data-if="n=2|3">
            <div className="ln " data-k="n2">
              <i>GitHub → CI</i>
              叫醒一台全新的電腦
            </div>
          </div>
          <div data-if="n=3">
            <div className="ln " data-k="n3">
              <i>CI</i>
              下載程式碼 → 安裝套件 → 跑全部測試
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mark">
          {" "}
          <div className="ttl">提交紀錄（main）</div>
          {" "}
          <div data-if="r=ok|bad">
            <div className="ln ok" data-k="commits">
              {"✓ 加入會員九折　"}
              <span className="muted">剛剛 · 你</span>
            </div>
            <div className="ln ok">
              {"✓ 修正運費計算　"}
              <span className="muted">昨天 · 你</span>
            </div>
          </div>
          {" "}
          <div data-if="r=bad">
            <div className="ln bad" data-k="merge">
              ✗ 合併請求：加入全館八折
              <div className="muted">跑測試這一步失敗：結帳金額測試</div>
            </div>
            <div className="card" data-k="block">可以設定成：沒通過就不能合併</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=file">
          {" "}
          <div className="ttl">設定一次，以後每次都自動</div>
          {" "}
          <div className="code" data-k="yml">{"# .github/workflows/test.yml\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci\n      - run: npm test"}</div>
          {" "}
          <div className="muted">GitHub 的這個功能叫 GitHub Actions</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一條線記住</div>
          {" "}
          <div className="col">
            <div className="card" data-k="k1">push</div>
            <div className="card" data-k="k2">機器人在全新的電腦跑測試</div>
            <div className="card" data-k="k3">標上 ✓ 或 ✗</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=forget" />
          <button data-set="hi=rush" />
          <button data-set="hi=xray" />
          <button data-set="hi=ci" />
          <button data-set="v=flow" />
          <button data-set="n=1" />
          <button data-set="hi=me" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=bot" />
          <button data-set="v=mark" />
          <button data-set="hi=commits" />
          <button data-set="r=bad" />
          <button data-set="hi=merge" />
          <button data-set="hi=block" />
          <button data-set="v=file" />
          <button data-set="hi=yml" />
          <button data-set="v=end" />
          <button data-set="hi=k2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
