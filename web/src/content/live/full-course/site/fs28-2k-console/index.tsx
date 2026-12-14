// fs28-2k-console:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端主控台"
export { css, js }

export default function Fs282kConsole() {
  return (
    <>
      {" "}
      <div className="page" data-v="console" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=console">主控台</button>
          <button type="button" data-set="v=cli">常見 CLI</button>
          <button type="button" data-set="v=risk">權限</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=console">
          {" "}
          <div className="ttl">加一個環境變數</div>
          <div className="sub">
            {"點了 "}
            <b>
              <span data-if="n=0">0</span>
              <span data-if="n=1">1</span>
              <span data-if="n=2">2</span>
              <span data-if="n=3">3</span>
              <span data-if="n=4">4</span>
              <span data-if="n=5">5</span>
              <span data-if="n=6">6</span>
              <span data-if="n=7">7</span>
            </b>
            {" 下"}
          </div>
          <div className="col">
            <div className="card " data-k="c1" data-if="n=1|2|3|4|5|6|7">☰ 執行服務</div>
            <div className="card " data-k="c2" data-if="n=2|3|4|5|6|7">komori-web（運作中）</div>
            <div className="card " data-k="c3" data-if="n=3|4|5|6|7">編輯並部署新版本</div>
            <div className="card " data-k="c4" data-if="n=4|5|6|7">變數與密鑰</div>
            <div className="card " data-k="c5" data-if="n=5|6|7">＋ 新增變數　SALE_MODE = chestnut</div>
            <div className="card " data-k="c6" data-if="n=6|7">部署</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cli">
          {" "}
          <div className="ttl">CLI：用打字下指令操作服務</div>
          <div className="col">
            <div className="card " data-k="x1">
              <b>gh</b>
              ：GitHub（Issue、PR、設定）
            </div>
            <div className="card " data-k="x2">
              <b>gcloud</b>
              ：Google Cloud
            </div>
            <div className="card " data-k="x3">
              <b>wrangler</b>
              ：Cloudflare
            </div>
            <div className="card " data-k="x4">
              第一次登入要
              <b>你本人</b>
              在瀏覽器完成
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=risk">
          {" "}
          <div className="ttl">權限也一起交出去了</div>
          <div className="col">
            <div className="card " data-k="r1">
              AI 用的是
              <b>你的</b>
              權限
            </div>
            <div className="card bad" data-k="r2">刪除、改正式環境的指令：執行前看清楚再允許</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">點來點去，或一行指令</div>
          <div className="col">
            <div className="card " data-k="e1">CLI：用指令操作服務</div>
            <div className="card " data-k="e2">AI 會打字，所以碰得到</div>
            <div className="card " data-k="e3">登入你來，危險的指令看清楚再允許</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">為什麼有了 CLI，這件設定可以交給 AI 做？</div>
          <div className="col">
            <div className="card " data-k="o0">AI 會打字下指令</div>
            <div className="card " data-k="o1">AI 會自己打開網頁主控台點按鈕</div>
            <div className="card " data-k="o2">CLI 不需要登入</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=console" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=c2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=c4" />
          <button data-set="n=5" />
          <button data-set="n=6" />
          <button data-set="hi=c6" />
          <button data-set="v=cli" />
          <button data-set="hi=x1" />
          <button data-set="hi=x4" />
          <button data-set="v=risk" />
          <button data-set="hi=r2" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
