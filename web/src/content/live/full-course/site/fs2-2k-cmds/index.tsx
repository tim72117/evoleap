// fs2-2k-cmds:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "四個指令"
export { css, js }

export default function Fs22kCmds() {
  return (
    <>
      {" "}
      <div className="page" data-v="cmds" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=cmds">四個指令</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=cmds">
          {" "}
          <div className="ttl">先學四個指令</div>
          {" "}
          <div className="grid2">
            {" "}
            <div className="card" data-k="pwd">
              <b className="mono">pwd</b>
              <div>
                我在哪？
                <span className="muted">print working directory</span>
              </div>
            </div>
            {" "}
            <div className="card" data-k="ls">
              <b className="mono">ls</b>
              <div>
                這裡有什麼？
                <span className="muted">list</span>
              </div>
            </div>
            {" "}
            <div className="card" data-k="cd">
              <b className="mono">cd 名稱</b>
              <div>
                走進去
                <span className="muted">；cd .. 退回上一層</span>
              </div>
            </div>
            {" "}
            <div className="card" data-k="mk">
              <b className="mono">mkdir 名稱</b>
              <div>
                新增資料夾
                <span className="muted">make directory</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="code" data-k="line" style={{ marginTop: "10px" }}>you@mac projects % ls -la</div>
          {" "}
          <div className="muted">誰　在哪個資料夾　等你打字的記號　你打的指令</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">四個指令</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="four">
              <b className="mono">pwd</b>
              {" 在哪　"}
              <b className="mono">ls</b>
              {" 有什麼"}
              <br />
              <b className="mono">cd</b>
              {" 走進去　"}
              <b className="mono">mkdir</b>
              {" 新增"}
            </div>
            {" "}
            <div className="card" data-k="go">
              <span className="mono">mkdir shop</span>
              {" → "}
              <span className="mono">cd shop</span>
              {" → "}
              <span className="mono">pwd</span>
              <br />
              /Users/you/projects/shop
            </div>
            {" "}
            <div className="card" data-k="err">
              看到錯誤，
              <b>從最後一段讀起</b>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=cmds" />
          <button data-set="hi=pwd" />
          <button data-set="hi=ls" />
          <button data-set="hi=cd" />
          <button data-set="hi=mk" />
          <button data-set="hi=line" />
          <button data-set="v=end" />
          <button data-set="hi=four" />
          <button data-set="hi=none" />
          <button data-set="hi=go" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
