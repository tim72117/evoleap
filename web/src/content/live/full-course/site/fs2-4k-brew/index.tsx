// fs2-4k-brew:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "套件管理器"
export { css, js }

export default function Fs24kBrew() {
  return (
    <>
      {" "}
      <div className="page" data-v="old" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=old">以前怎麼裝</button>
          <button type="button" data-set="v=store">套件管理器</button>
          <button type="button" data-set="v=four">常用四招</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=old">
          {" "}
          <div className="ttl">以前裝一個工具</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">🔍 找官網　→　⬇️ 下載　→　🗜 解壓縮</div>
            {" "}
            <div className="card">📂 搬到資料夾　→　🛤 自己設定 PATH</div>
            {" "}
            <div className="card" data-k="warn">🔁 要更新？全部重來</div>
            {" "}
          </div>
          {" "}
          <div className="muted">每個工具都這樣裝一次，還要記得它們放在哪。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=store">
          {" "}
          <div className="ttl">🏪 指令工具的 App Store</div>
          {" "}
          <div className="col" data-k="store">
            {" "}
            <div className="card">
              <b>macOS：Homebrew</b>
              <div className="code">brew install tree</div>
            </div>
            {" "}
            <div className="card">
              <b>Windows：winget</b>
              <div className="code">winget install Git.Git</div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }}>一行：自動下載、放到 PATH 找得到的地方、記下裝過什麼。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=four">
          {" "}
          <div className="ttl">常用四招</div>
          {" "}
          <table data-k="t">
            <tbody>
              <tr>
                <th>要做什麼</th>
                <th>Mac</th>
                <th>Windows</th>
              </tr>
              <tr data-k="in">
                <td>安裝</td>
                <td className="mono">brew install git</td>
                <td className="mono">winget install Git.Git</td>
              </tr>
              <tr data-k="up">
                <td>更新</td>
                <td className="mono">brew upgrade git</td>
                <td className="mono">winget upgrade Git.Git</td>
              </tr>
              <tr data-k="rm">
                <td>移除</td>
                <td className="mono">brew uninstall git</td>
                <td className="mono">winget uninstall Git.Git</td>
              </tr>
              <tr data-k="ls">
                <td>裝了哪些</td>
                <td className="mono">brew list</td>
                <td className="mono">winget list</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一行裝好，一行更新，一行移除</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">
              Mac：
              <b>brew</b>
              {"　·　Windows："}
              <b>winget</b>
            </div>
            {" "}
            <div className="card" data-k="up">
              更新：
              <span className="mono">brew upgrade git</span>
            </div>
            {" "}
            <div className="card muted">沒用 Homebrew 裝過的，要先 brew install；brew list 看裝過哪些</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=old" />
          <button data-set="hi=warn" />
          <button data-set="v=store" />
          <button data-set="hi=store" />
          <button data-set="v=four" />
          <button data-set="hi=t" />
          <button data-set="hi=in" />
          <button data-set="hi=up" />
          <button data-set="hi=rm" />
          <button data-set="hi=ls" />
          <button data-set="hi=none" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
