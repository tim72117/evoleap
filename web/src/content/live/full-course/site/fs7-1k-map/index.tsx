// fs7-1k-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "資料夾就是給 AI 的地圖"
export { css, js }

export default function Fs71kMap() {
  return (
    <>
      {" "}
      <div className="page" data-v="messy" data-hi="none" data-a="no" data-b="no">
        {"\n"}
        <nav>
          <button type="button" data-set="v=messy">亂放的</button>
          <button type="button" data-set="v=find">AI 怎麼找</button>
          <button type="button" data-set="v=tidy">好地圖</button>
          <button type="button" data-set="v=git">舊版本</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=messy">
          {"\n"}
          <div className="ttl">哪一個才是「關於我」？</div>
          {"\n"}
          <div className="card tree">
            <div>profile/</div>
            <div>{"  final.html"}</div>
            <div>{"  final2.html"}</div>
            <div data-k="f2">{"  final2-改.html"}</div>
            <div>{"  page3.html"}</div>
            <div>{"  main.js　test.js　untitled.js"}</div>
            <div>{"  style-old.css"}</div>
            <div>{"  新增資料夾/"}</div>
            <div>{"    index copy.html　a.html"}</div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=find">
          {"\n"}
          <div className="muted">你說：把「關於我」那一頁的標題改大一點</div>
          {"\n"}
          <div className="col">
            {"\n"}
            <div className="card" data-k="bad">
              <b>亂放的專案</b>
              <div className="chips" style={{ margin: "4px 0 0" }}>
                <button className="chip" data-set="a=yes">讓 AI 找</button>
              </div>
              <div data-if="a=yes">讀了 9 個檔案，才猜是 final2-改.html，還不確定 final2.html 要不要改</div>
            </div>
            {"\n"}
            <div className="card" data-k="tidy">
              <b>整理好的專案</b>
              <div className="chips" style={{ margin: "4px 0 0" }}>
                <button className="chip" data-set="b=yes">讓 AI 找</button>
              </div>
              <div data-if="b=yes">看名稱就知道是 src/pages/about.html，讀 1 個檔案就動手</div>
            </div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=tidy">
          {"\n"}
          <div className="ttl">好地圖長這樣</div>
          {"\n"}
          <div className="card tree">
            <div>profile/</div>
            <div data-k="src">{"  src/"}</div>
            <div data-k="pages">{"    pages/"}</div>
            <div data-k="files">
              {"      home.html　about.html"}
              <br />
              {"      works.html"}
            </div>
            <div>{"    styles/　base.css"}</div>
            <div>{"    scripts/　hello.js"}</div>
            <div data-k="readme">{"  README.md"}</div>
            <div>{"  package.json"}</div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=git">
          {"\n"}
          <div className="ttl">名字就是說明</div>
          {"\n"}
          <div className="col">
            {"\n"}
            <div className="card" data-k="no">
              ✕ final2-改.html　✕ 新增資料夾/
              <br />
              ✕ test.js（其實是正式的程式）
            </div>
            {"\n"}
            <div className="card" data-k="yes">✓ src/pages/about.html</div>
            {"\n"}
            <div className="card" data-k="commit">舊版本交給 Git 的 commit，不用靠複製檔案保存</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">好地圖三件事</div>
          {"\n"}
          <div className="col">
            {"\n  "}
            <div className="card" data-k="use">按用途分資料夾</div>
            {"\n  "}
            <div className="card" data-k="name">檔名說出內容</div>
            {"\n  "}
            <div className="card" data-k="doc">README 說明怎麼分</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="hi=f2" />
          <button data-set="v=find" />
          <button data-set="a=yes" />
          <button data-set="hi=bad" />
          <button data-set="b=yes" />
          <button data-set="hi=tidy" />
          <button data-set="v=tidy" />
          <button data-set="hi=src" />
          <button data-set="hi=files" />
          <button data-set="hi=readme" />
          <button data-set="v=git" />
          <button data-set="hi=no" />
          <button data-set="hi=commit" />
          <button data-set="v=end" />
          <button data-set="hi=name" />
          <button data-set="hi=use" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
