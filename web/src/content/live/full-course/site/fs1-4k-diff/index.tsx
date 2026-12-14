// fs1-4k-diff:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "找不同"
export { css, js }

export default function Fs14kDiff() {
  return (
    <>
      {" "}
      <div className="page" data-v="spot" data-hi="none" data-ans="no">
        {" "}
        <nav>
          <button type="button" data-set="v=spot">找不同</button>
          <button type="button" data-set="v=diff">差異</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=spot">
          {" "}
          <div className="ttl">找不同：AI 改了哪裡？</div>
          {" "}
          <div className="two">
            {" "}
            <div className="card">
              <div className="muted">改之前</div>
              <div className="pg">
                <div className="t">Hello！</div>
                <div>我是新手，正在學做網站。</div>
                <span className="b">聯絡我</span>
              </div>
            </div>
            {" "}
            <div className="card">
              <div className="muted">改之後</div>
              <div className="pg after">
                <div className="t">Hello！我是小安</div>
                <div>我是新手，正在學做網站。</div>
                <span className="b big">聯絡我</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="chips" style={{ marginTop: "10px" }}>
            <button className="chip" data-set="ans=yes">看答案</button>
          </div>
          {" "}
          <div className="card" data-if="ans=yes">
            三個地方：
            <b>標題</b>
            、
            <b>按鈕大小</b>
            、
            <b>背景色</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=diff">
          {" "}
          <div className="ttl">差異：改前改後疊在一起</div>
          {" "}
          <div className="sub">hello.html</div>
          {" "}
          <div className="code">
            <div>{"  <body>"}</div>
            <div className="del" data-k="del">{"-   <h1>Hello！</h1>"}</div>
            <div className="add" data-k="add">{"+   <h1>Hello！我是小安</h1>"}</div>
            <div data-k="same">{"    <p>我是新手，正在學做網站。</p>"}</div>
            <div>{"  </body>"}</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">看檔名 → 看紅綠 → 對照說明</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="s1">① 看檔名</div>
            {" "}
            <div className="card" data-k="s2">② 看紅綠</div>
            {" "}
            <div className="card" data-k="s3">③ 對照它的說明</div>
            {" "}
          </div>
          {" "}
          <div className="muted">對得上就接受；不滿意就直接說要改哪裡</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=spot" />
          <button data-set="ans=yes" />
          <button data-set="v=diff" />
          <button data-set="hi=del" />
          <button data-set="hi=add" />
          <button data-set="hi=same" />
          <button data-set="v=end" />
          <button data-set="hi=s2" />
          <button data-set="hi=s3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
