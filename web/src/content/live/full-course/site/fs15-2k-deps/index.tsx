// fs15-2k-deps:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "你的網站裝了多少東西"
export { css, js }

export default function Fs152kDeps() {
  return (
    <>
      {" "}
      <div className="page" data-v="food" data-hi="none" data-n="0" data-t="0" data-d="0" data-a="0" data-q="0">
        {" "}
        <nav>
          <button type="button" data-set="v=food">食品回收</button>
          <button type="button" data-set="v=tree">套件樹</button>
          <button type="button" data-set="v=deep">漏洞</button>
          <button type="button" data-set="v=sev">等級</button>
          <button type="button" data-set="v=ask">兩個問題</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=food">
          {" "}
          <div className="ttl">想像你開一家麵店</div>
          <div className="col">
            <div className="card" data-k="news">新聞：某牌醬油某一批有問題，請店家停用</div>
            <div className="card" data-k="you" data-if="n=1">
              你沒做錯什麼，但
              <b>湯是你端給客人的</b>
            </div>
            <div className="card" data-k="pkg" data-if="n=1">套件 = 別人寫好、你拿來用的程式，像做菜用的醬油</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tree">
          {" "}
          <div className="ttl">你的網站用了哪些套件？</div>
          <div className="card" data-k="six">
            你自己裝的：
            <b>6 個</b>
            <div className="muted">express、image-tools、date-fns、mailer、react、zod</div>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card mid" data-k="all" data-if="t=1">
            {"展開來，一共 "}
            <div className="num">847</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=deep">
          {" "}
          <div className="ttl">漏洞藏在深處</div>
          <div className="col">
            <div className="card">你的網站</div>
            <div className="card" data-if="d=1|2|3">
              {"└ image-tools　"}
              <span className="muted">（你裝的）</span>
            </div>
            <div className="card" data-if="d=2|3">{"　└ 讀照片資訊的套件"}</div>
            <div className="card" data-k="bad" data-if="d=3">
              {"　　└ "}
              <b>tiny-buffer</b>
              {" "}
              <span className="tag r">有漏洞</span>
            </div>
          </div>
          <div className="code" data-k="audit" data-if="a=1">$ npm audit</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sev">
          {" "}
          <div className="ttl">風險等級</div>
          <div className="sub">看兩件事：容不容易利用、後果多嚴重</div>
          <div className="col">
            <div className="card" data-k="high">
              <span className="tag r">嚴重</span>
              {" "}
              <span className="tag r">高</span>
              <div>
                從網路就能觸發：當掉、洩漏資料、被控制。
                <b>優先處理</b>
              </div>
            </div>
            <div className="card" data-k="low">
              <span className="tag y">中</span>
              {" "}
              <span className="tag g">低</span>
              <div>看情況排進計畫</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ask">
          {" "}
          <div className="ttl">等級不是全部，還要問</div>
          <div className="col">
            <div className="card" data-k="q1">1. 這個套件是不是只在開發時用？</div>
            <div className="card" data-k="q2">2. 有問題的功能，我有用到嗎？</div>
            <div className="card" data-k="top" data-if="q=1">跑在正式網站 + 高風險 → 最優先</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">套件的漏洞就是你的漏洞</div>
          <div className="card" data-k="all">
            <div className="big">先看等級，再看有沒有用到</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=food" />
          <button data-set="hi=news" />
          <button data-set="n=1" />
          <button data-set="hi=you" />
          <button data-set="hi=pkg" />
          <button data-set="v=tree" />
          <button data-set="hi=six" />
          <button data-set="t=1" />
          <button data-set="hi=all" />
          <button data-set="v=deep" />
          <button data-set="d=1" />
          <button data-set="d=2" />
          <button data-set="d=3" />
          <button data-set="hi=bad" />
          <button data-set="a=1" />
          <button data-set="hi=audit" />
          <button data-set="v=sev" />
          <button data-set="hi=high" />
          <button data-set="hi=low" />
          <button data-set="v=ask" />
          <button data-set="hi=q1" />
          <button data-set="hi=q2" />
          <button data-set="v=end" />
          <button data-set="hi=top" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
