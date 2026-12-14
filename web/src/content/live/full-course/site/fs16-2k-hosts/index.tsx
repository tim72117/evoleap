// fs16-2k-hosts:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "三個平台比一比"
export { css, js }

export default function Fs162kHosts() {
  return (
    <>
      {" "}
      <div className="page" data-v="scene" data-hi="none" data-q="0" data-p="0">
        {" "}
        <nav>
          <button type="button" data-set="v=scene">情境</button>
          <button type="button" data-set="v=table">比較表</button>
          <button type="button" data-set="v=prev">預覽網址</button>
          <button type="button" data-set="v=deploy">自動部署</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=scene">
          {" "}
          <div className="ttl">想試做新菜單，先傳給店長看</div>
          <div className="sub">客人不能看到還沒定案的版本</div>
          <div className="col">
            <div className="card" data-k="a">A. 直接改正式網站，看完再改回來</div>
            <div className="card" data-k="b">B. 給新版另一個網址</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=table">
          {" "}
          <div className="ttl">三個平台，都能免費放靜態網站</div>
          <div className="sub">連上 GitHub,push 就上線</div>
          <table>
            <tbody>
              <tr>
                <th />
                <th>Cloudflare Pages</th>
                <th>Vercel</th>
                <th>Netlify</th>
              </tr>
              <tr data-k="quota">
                <td>免費額度</td>
                <td>流量不限，每月建置次數有上限</td>
                <td>免費方案限個人、非商業用途</td>
                <td>每月固定用量額度</td>
              </tr>
              <tr>
                <td>預覽網址</td>
                <td>每個分支</td>
                <td>每次 push</td>
                <td>每個合併請求</td>
              </tr>
              <tr data-k="auto">
                <td>自動部署</td>
                <td>push 就上線</td>
                <td>push 就上線</td>
                <td>push 就上線</td>
              </tr>
              <tr data-k="cli">
                <td>命令列工具</td>
                <td className="mono">wrangler</td>
                <td className="mono">vercel</td>
                <td className="mono">netlify</td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="note" data-if="q=1">額度常常改，請 AI 查官網最新說明</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=prev">
          {" "}
          <div className="ttl">預覽網址</div>
          <div className="col">
            <div className="card" data-k="main">
              <span className="tag">main 正式版</span>
              <div className="mono">bakery-7ka.pages.dev</div>
            </div>
            <div className="card" data-k="br" data-if="p=1|2">
              <span className="tag y">分支：新菜單</span>
              <div className="mono">new-menu.bakery-7ka.pages.dev</div>
              <div className="muted">先傳給店長看</div>
            </div>
            <div className="card" data-k="merge" data-if="p=2">店長看過沒問題 → 合併回 main，正式網址才換新版</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=deploy">
          {" "}
          <div className="ttl">自動部署</div>
          <div className="col">
            <div className="card" data-k="link">第一次：把平台和 GitHub 連起來（你在網頁上按）</div>
            <div className="card" data-k="push">之後每次 push，平台自己抓新檔案、重新發布</div>
            <div className="card" data-k="cli2">命令列工具 = 打字下指令；AI 碰得到，就能幫你部署</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">選一家當第二個平台</div>
          <div className="card" data-k="all">
            <div className="big">連一次帳號，之後交給 AI</div>
          </div>
          <div className="sub" style={{ marginTop: "8px" }}>名詞：免費額度、預覽網址、自動部署、命令列工具</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=scene" />
          <button data-set="hi=b" />
          <button data-set="v=table" />
          <button data-set="hi=quota" />
          <button data-set="q=1" />
          <button data-set="hi=note" />
          <button data-set="v=prev" />
          <button data-set="hi=main" />
          <button data-set="p=1" />
          <button data-set="hi=br" />
          <button data-set="p=2" />
          <button data-set="hi=merge" />
          <button data-set="v=deploy" />
          <button data-set="hi=push" />
          <button data-set="hi=cli2" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="hi=a" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
