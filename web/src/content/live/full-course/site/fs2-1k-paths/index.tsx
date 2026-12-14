// fs2-1k-paths:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "檔案的地址：路徑"
export { css, js }

export default function Fs21kPaths() {
  return (
    <>
      {" "}
      <div className="page" data-v="two" data-hi="none" data-m="none" data-n="1">
        {" "}
        <nav>
          <button type="button" data-set="v=two">兩種地址</button>
          <button type="button" data-set="v=map">路徑</button>
          <button type="button" data-set="v=sync">同步資料夾</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">檔案也有兩種地址</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="rel">
              <span className="tag y">看你站在哪裡</span>
              <div className="big">「三樓左邊那間」</div>
              <div className="muted">要先站在你家大樓裡才聽得懂</div>
            </div>
            {" "}
            <div className="card" data-k="abs">
              <span className="tag g">在哪裡說都通</span>
              <div className="big">「信義路五段 7 號 3 樓」</div>
              <div className="muted">完整地址</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=map">
          {" "}
          <div className="tree">
            <div className="row " data-k="root">💽 /（最上層）</div>
            <div className="row in" data-k="users">📁 Users</div>
            <div className="row in2" data-k="you">📁 you（家目錄 ~）</div>
            <div className="row in3" data-k="projects">📁 projects</div>
            <div className="row in4" data-k="hello">
              {"📁 hello "}
              <span className="tag y">📍 你在這裡</span>
            </div>
            <div className="row in5" data-k="logo">📁 images / 🖼 logo.png</div>
            <div className="row in5 hid" data-k="hidden">📁 .git　📄 .env</div>
            <div className="row in4" data-k="shop">📁 shop / 📄 index.html</div>
          </div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="m=abs">絕對路徑</button>
            <button className="chip" data-set="m=rel">相對路徑</button>
            <button className="chip" data-set="m=up">../ 上一層</button>
            <button className="chip" data-set="m=hid">隱藏檔</button>
          </div>
          {" "}
          <div className="card" data-if="m=none">這是一台電腦的資料夾，一層包一層</div>
          {" "}
          <div className="card" data-if="m=abs" data-k="pa">
            <div className="code">/Users/you/projects/hello/images/logo.png</div>
            在哪裡打都一樣
          </div>
          {" "}
          <div className="card" data-if="m=rel" data-k="pr">
            <div className="code">images/logo.png</div>
            換個地方站，意思就變了
          </div>
          {" "}
          <div className="card" data-if="m=up" data-k="pu">
            <div className="code">../shop/index.html</div>
            從 hello 往上到 projects，再進 shop
          </div>
          {" "}
          <div className="card" data-if="m=hid" data-k="ph">
            <b>.git、.env</b>
            ：平常看不到，Mac 按 ⌘⇧. 顯示
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sync">
          {" "}
          <div className="ttl">專案不要放在雲端同步資料夾</div>
          {" "}
          <div className="sub">例如 iCloud 的「桌面與文件」、OneDrive、Dropbox</div>
          {" "}
          <div className="card mono" data-k="list">
            {"📁 ~/Documents/bakery "}
            <span className="tag">同步中…</span>
            <div data-if="n=1">node_modules/ ⬆ 上傳中 12,483 / 40,211</div>
            <div data-if="n=2">
              index.html
              <br />
              {"index 2.html "}
              <span className="tag r">衝突副本</span>
            </div>
            <div data-if="n=3">
              {".git/ "}
              <span className="tag y">部分檔案只在雲端</span>
            </div>
          </div>
          {" "}
          <div className="col" style={{ marginTop: "8px" }}>
            {" "}
            <div className="card" data-if="n=1">① 幾萬個小檔一直上傳，電腦變慢</div>
            {" "}
            <div className="card" data-if="n=2">② 兩台電腦同時改，冒出「2」副本</div>
            {" "}
            <div className="card" data-if="n=3">③ 檔案被搬到雲端，程式找不到</div>
            {" "}
            <div className="card" data-if="n=4" data-k="ok">
              <b>✅ 放在 ~/projects</b>
              ，備份交給 Git 與 GitHub
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">絕對路徑哪裡都通，相對路徑看你站哪</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="abs">
              {"絕對路徑：從 "}
              <b>/</b>
              {" 開始的完整地址"}
            </div>
            {" "}
            <div className="card" data-k="rel">
              相對路徑：從「你在這裡」出發，
              <b>..</b>
              {" 是上一層"}
            </div>
            {" "}
            <div className="card" data-k="hid">
              <b>.</b>
              {" 開頭的是隱藏檔"}
            </div>
            {" "}
            <div className="card" data-k="dir">
              {"專案放 "}
              <b>~/projects</b>
              ，不放同步資料夾
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=two" />
          <button data-set="hi=rel" />
          <button data-set="hi=abs" />
          <button data-set="v=map" />
          <button data-set="hi=hello" />
          <button data-set="m=abs" />
          <button data-set="hi=none" />
          <button data-set="hi=pa" />
          <button data-set="m=rel" />
          <button data-set="hi=pr" />
          <button data-set="m=up" />
          <button data-set="hi=pu" />
          <button data-set="m=hid" />
          <button data-set="hi=ph" />
          <button data-set="v=sync" />
          <button data-set="hi=list" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=ok" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
