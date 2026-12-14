// fs6-3k-undo:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "改壞了怎麼救"
export { css, js }

export default function Fs63kUndo() {
  return (
    <>
      {" "}
      <div className="page" data-v="map" data-hi="none" data-s="0">
        {" "}
        <nav>
          <button type="button" data-set="v=map">兩個問題</button>
          <button type="button" data-set="v=log">紀錄</button>
          <button type="button" data-set="v=danger">小心</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=map">
          {" "}
          <div className="ttl">改壞了！先問</div>
          {" "}
          <div className="card" data-k="q1">
            <b>這個錯誤，已經 commit 了嗎？</b>
          </div>
          {" "}
          <div className="row" style={{ margin: "8px 0" }}>
            {" "}
            <div className="card" data-k="restore">
              <span className="tag">還沒</span>
              <div className="big">git restore</div>
              <div className="muted">變回上次 commit 的樣子</div>
            </div>
            {" "}
            <div className="card" data-k="q2">
              <span className="tag y">已經</span>
              <div className="big">別人拿到了嗎？</div>
              <div className="muted">推上 GitHub、上線</div>
            </div>
          </div>
          {" "}
          <div className="row">
            {" "}
            <div className="card" data-k="revert">
              <span className="tag g">拿到了</span>
              <div className="big">git revert</div>
              <div className="muted">新增反向的 commit</div>
            </div>
            {" "}
            <div className="card" data-k="reset">
              <span className="tag r">只在自己電腦</span>
              <div className="big">git reset</div>
              <div className="muted">從紀錄拿掉（改寫紀錄）</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=log">
          {" "}
          <div className="code" data-k="cmd">
            <span data-if="s=0">$ git log</span>
            <span data-if="s=1">{"$ git status\n  修改  index.html（「關於我」不見了）"}</span>
            <span data-if="s=2">$ git restore index.html</span>
            <span data-if="s=3">$ git revert HEAD</span>
            <span data-if="s=4">$ git commit -m "試做彩色背景"</span>
            <span data-if="s=5">$ git reset HEAD~1</span>
          </div>
          {" "}
          <div className="log" data-k="log" style={{ marginTop: "8px" }}>
            {" "}
            <div className="card" data-if="s=4" data-k="last">● 試做彩色背景</div>
            {" "}
            <div className="card" data-if="s=3|4|5" data-k="rev">● 還原「名字改成綠色」</div>
            {" "}
            <div className="card" data-k="green">● 名字改成綠色</div>
            {" "}
            <div className="card">● 加上作品集</div>
            {" "}
            <div className="card">● 建立介紹頁</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=danger">
          {" "}
          <div className="ttl">看到這些要停下來</div>
          {" "}
          <div className="code" data-k="cmds">{"git reset --hard\ngit push --force\ngit commit --amend"}</div>
          {" "}
          <div className="card" data-k="ask" style={{ marginTop: "8px" }}>先請 AI 說明：會影響哪些 commit？出事能不能救回來？</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三種後悔藥</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="restore">
              還沒 commit：
              <b>restore</b>
            </div>
            {" "}
            <div className="card" data-k="revert">
              已經推上去：
              <b>revert</b>
            </div>
            {" "}
            <div className="card" data-k="reset">
              只在自己電腦：
              <b>reset</b>
              （改寫紀錄）
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=q1" />
          <button data-set="hi=restore" />
          <button data-set="v=log" />
          <button data-set="s=1" />
          <button data-set="hi=cmd" />
          <button data-set="s=2" />
          <button data-set="hi=log" />
          <button data-set="v=map" />
          <button data-set="hi=q2" />
          <button data-set="hi=revert" />
          <button data-set="s=3" />
          <button data-set="hi=rev" />
          <button data-set="hi=green" />
          <button data-set="hi=reset" />
          <button data-set="s=4" />
          <button data-set="hi=last" />
          <button data-set="s=5" />
          <button data-set="v=danger" />
          <button data-set="hi=cmds" />
          <button data-set="hi=ask" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
