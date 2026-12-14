// fs28-4k-reach:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 碰得到嗎"
export { css, js }

export default function Fs284kReach() {
  return (
    <>
      {" "}
      <div className="page" data-v="two" data-hi="none" data-n="0" data-c="1">
        {" "}
        <nav>
          <button type="button" data-set="v=two">分一分</button>
          <button type="button" data-set="v=team">合作</button>
          <button type="button" data-set="v=mask">截圖前</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">這件事，AI 碰得到嗎？</div>
          <div className="two">
            <div className="col">
              <span className="tag g">AI 可以自己做</span>
              <div className="card" data-k="y1" data-if="n=1|2|3|4|5|6">改程式、跑測試</div>
              <div className="card" data-k="y2" data-if="n=2|3|4|5|6">部署（用 CLI）</div>
              <div className="card" data-k="y3" data-if="n=3|4|5|6">查 DNS 生效了沒</div>
            </div>
            <div className="col">
              <span className="tag r">只有你能做</span>
              <div className="card" data-k="n1" data-if="n=4|5|6">輸入付款資料</div>
              <div className="card" data-k="n2" data-if="n=5|6">簡訊驗證碼、兩步驟驗證</div>
              <div className="card" data-k="n3" data-if="n=6">沒有 API 的網頁後台</div>
            </div>
          </div>
          <div className="card " data-k="why" data-if="n=6">兩種原因：要你本人，或沒有給程式用的窗口</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=team">
          {" "}
          <div className="ttl">碰不到時怎麼合作</div>
          <div className="sub">AI 寫步驟 → 你做 → 截圖回報</div>
          <div className="msg" data-k="t1">AI：第 3 步：環境選「正式」，按「新增端點」。做完截圖給我。</div>
          <div className="msg me" data-if="c=2|3">［截圖］右上角寫「測試模式」</div>
          <div className="msg" data-k="t3" data-if="c=3">AI：你還在測試模式。先切到「正式」再繼續。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mask">
          {" "}
          <div className="ttl">截圖前先遮住</div>
          <div className="col">
            <div className="card bad" data-k="m1">卡號、密碼</div>
            <div className="card bad" data-k="m2">驗證碼</div>
            <div className="card bad" data-k="m3">完整的金鑰</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">AI 碰不到的地方</div>
          <div className="col">
            <div className="card " data-k="e1">AI 碰得到：有 CLI、API、MCP</div>
            <div className="card " data-k="e2">只有你：付款、身分驗證、沒有 API 的後台</div>
            <div className="card " data-k="e3">合作：AI 寫步驟 → 你做 → 截圖回報</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">下面哪一件事，一定要你本人做？</div>
          <div className="col">
            <div className="card " data-k="o0">跑測試</div>
            <div className="card " data-k="o1">輸入手機簡訊驗證碼</div>
            <div className="card " data-k="o2">用 CLI 部署</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=y1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=y3" />
          <button data-set="n=4" />
          <button data-set="hi=n1" />
          <button data-set="n=5" />
          <button data-set="hi=n2" />
          <button data-set="n=6" />
          <button data-set="hi=n3" />
          <button data-set="hi=why" />
          <button data-set="v=team" />
          <button data-set="hi=t1" />
          <button data-set="c=2" />
          <button data-set="c=3" />
          <button data-set="hi=t3" />
          <button data-set="v=mask" />
          <button data-set="hi=m3" />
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
