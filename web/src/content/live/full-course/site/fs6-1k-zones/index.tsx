// fs6-1k-zones:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "幫專案存檔"
export { css, js }

export default function Fs61kZones() {
  return (
    <>
      {" "}
      <div className="page" data-v="zones" data-hi="none" data-s="0">
        {" "}
        <nav>
          <button type="button" data-set="v=zones">三個位置</button>
          <button type="button" data-set="v=diff">看清楚改了什麼</button>
          <button type="button" data-set="v=msg">訊息</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=zones">
          {" "}
          <div className="row">
            {" "}
            <div className="card zone" data-k="work">
              <b>工作區</b>
              <div className="muted">你的桌面</div>
              {" "}
              <span className="f m" data-if="s=1|2|3">index.html</span>
              <span className="f m" data-if="s=2|3|4|5">styles.css</span>
              <span className="f n" data-k="notes" data-if="s=3|4|5|6|7">notes.txt</span>
            </div>
            {" "}
            <div className="card zone" data-k="stage">
              <b>暫存區</b>
              <div className="muted">要寄的箱子</div>
              {" "}
              <span className="f" data-if="s=4">index.html</span>
              <span className="f" data-if="s=6">styles.css</span>
            </div>
            {" "}
            <div className="card zone" data-k="repo">
              <b>儲存庫</b>
              <div className="muted">寄出的包裹</div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="log" data-k="log" style={{ marginTop: "8px" }}>
            {" "}
            <div className="card" data-if="s=7" data-k="c3">● 名字改成綠色</div>
            {" "}
            <div className="card" data-if="s=5|6|7" data-k="c2">● 加上作品集區塊</div>
            {" "}
            <div className="card">● 建立介紹頁</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=diff">
          {" "}
          <div className="ttl">存之前，先看</div>
          {" "}
          <div className="code" data-k="status">{"$ git status\n  修改  index.html\n  修改  styles.css\n  新檔  notes.txt"}</div>
          {" "}
          <div className="code" data-k="diff" style={{ marginTop: "8px" }}>
            {"$ git diff index.html\n   </section>\n"}
            <span className="add">{"+  <section id=\"works\" class=\"block\">"}</span>
            {"\n"}
            <span className="add">{"+    <h2>作品集</h2>"}</span>
            {"\n"}
            <span className="add">{"+  </section>"}</span>
            {"\n   <footer>"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=msg">
          {" "}
          <div className="ttl">commit 訊息是箱子上的標籤</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="bad">
              <span className="tag r">不好</span>
              {" update"}
              <br />
              <span className="tag r">不好</span>
              {" 改了一些東西"}
            </div>
            {" "}
            <div className="card" data-k="good">
              <span className="tag g">好</span>
              {" 加上作品集區塊"}
              <br />
              <span className="tag g">好</span>
              {" 修正手機上導覽列被切掉"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三個位置</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="work">
              <b>工作區</b>
              ：改了還沒挑
            </div>
            {" "}
            <div className="card" data-k="stage">
              <b>暫存區</b>
              ：這次要存的
            </div>
            {" "}
            <div className="card" data-k="commit">
              <b>commit</b>
              ：存好的存檔點
            </div>
            {" "}
            <div className="card" data-k="one">一個 commit 只放一件事</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=work" />
          <button data-set="hi=stage" />
          <button data-set="hi=repo" />
          <button data-set="hi=log" />
          <button data-set="s=1" />
          <button data-set="s=2" />
          <button data-set="s=3" />
          <button data-set="v=diff" />
          <button data-set="hi=status" />
          <button data-set="hi=diff" />
          <button data-set="v=zones" />
          <button data-set="s=4" />
          <button data-set="s=5" />
          <button data-set="hi=c2" />
          <button data-set="s=6" />
          <button data-set="s=7" />
          <button data-set="hi=c3" />
          <button data-set="hi=notes" />
          <button data-set="v=msg" />
          <button data-set="hi=bad" />
          <button data-set="hi=good" />
          <button data-set="v=end" />
          <button data-set="hi=one" />
          <button data-set="hi=commit" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
