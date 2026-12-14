// fs3-1k-vscode:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "編輯器的三個區域"
export { css, js }

export default function Fs31kVscode() {
  return (
    <>
      {" "}
      <div className="page" data-v="zones" data-hi="none" data-z="0" data-n="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=zones">三個區域</button>
          <button type="button" data-set="v=like">比喻</button>
          <button type="button" data-set="v=real">實際看一次</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=zones">
          {" "}
          <div className="ttl">編輯器的三個區域</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="z=1">① 檔案總管</button>
            <button className="chip" data-set="z=2">② 編輯區</button>
            <button className="chip" data-set="z=3">③ 終端機</button>
          </div>
          {" "}
          <div className="vs">
            {" "}
            <div className="side z1" data-k="zf">
              <b>HELLO</b>
              <div>📄 index.html</div>
              <div>🎨 style.css</div>
              <div>📝 notes.md</div>
            </div>
            {" "}
            <div className="main">
              {" "}
              <div className="ed z2 mono" data-k="ze">
                <div className="muted">index.html</div>
                {"1 <!DOCTYPE html>"}
                <br />
                {"2 <h1>Hello！</h1>"}
                <br />
                {"3 <p>我是新手</p>"}
              </div>
              {" "}
              <div className="tm z3 mono" data-k="zt">
                you@mac hello % pwd
                <br />
                /Users/you/projects/hello
                <br />
                you@mac hello % ▌
              </div>
              {" "}
            </div>
          </div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-if="z=1">
            打開的是一整個資料夾，這就是
            <b>工作區</b>
          </div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-if="z=2">點左邊的檔案，在這裡打開、修改、存檔</div>
          {" "}
          <div className="card" style={{ marginTop: "8px" }} data-if="z=3">終端機一打開，就站在這個資料夾裡</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=like">
          {" "}
          <div className="ttl">資料夾是今天的工作箱</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="box">📦 資料夾 ＝ 今天打開的工作箱</div>
            {" "}
            <div className="card" data-k="desk">🪵 編輯區 ＝ 桌面</div>
            {" "}
            <div className="card" data-k="tool">🔧 內建終端機 ＝ 桌上的工具機</div>
            {" "}
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>三樣東西都對著同一個箱子</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=real">
          {" "}
          <div className="sub">工作區 hello</div>
          {" "}
          <div className="vs">
            {" "}
            <div className="side">
              <b>HELLO</b>
              <div data-k="files">
                📄 index.html
                <br />
                🎨 style.css
              </div>
            </div>
            {" "}
            <div className="main">
              {" "}
              <div className="ed mono" data-k="edit">
                <div className="muted">index.html</div>
                {"<!DOCTYPE html>"}
                <br />
                {"<h1>Hello！</h1>"}
                <br />
                {"<p>我是新手</p>"}
                <span data-if="n=1">
                  <br />
                  <span className="new">{"<button>聯絡我</button>"}</span>
                </span>
              </div>
              {" "}
              <div className="tm mono" data-k="term">
                {"you@mac hello % "}
                <span data-if="t=1|2">
                  pwd
                  <br />
                  /Users/you/projects/hello
                  <br />
                  {"you@mac hello % "}
                </span>
                <span data-if="t=2">
                  ls
                  <br />
                  index.html　style.css
                  <br />
                  {"you@mac hello % "}
                </span>
                ▌
              </div>
              {" "}
            </div>
          </div>
          {" "}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="n=1" data-if="n=0">加一行</button>
            <button className="chip" data-set="t=1" data-if="t=0">打 pwd</button>
            <button className="chip" data-set="t=2" data-if="t=1">打 ls</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">打開資料夾，三塊都對著它</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">左：檔案　中：編輯　下：終端機</div>
            {" "}
            <div className="card" data-k="pwd">
              終端機打開就站在工作區
              <div className="code">/Users/you/projects/hello</div>
              不用再 cd
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=zones" />
          <button data-set="z=1" />
          <button data-set="hi=zf" />
          <button data-set="z=2" />
          <button data-set="hi=ze" />
          <button data-set="z=3" />
          <button data-set="hi=zt" />
          <button data-set="v=like" />
          <button data-set="hi=box" />
          <button data-set="hi=desk" />
          <button data-set="hi=tool" />
          <button data-set="v=real" />
          <button data-set="hi=files" />
          <button data-set="n=1" />
          <button data-set="hi=edit" />
          <button data-set="t=1" />
          <button data-set="hi=term" />
          <button data-set="t=2" />
          <button data-set="v=end" />
          <button data-set="hi=none" />
          <button data-set="hi=pwd" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
