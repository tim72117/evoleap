// fs2-3k-path:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "PATH 怎麼找指令"
export { css, js }

export default function Fs23kPath() {
  return (
    <>
      {" "}
      <div className="page" data-v="how" data-hi="none" data-c="none">
        {" "}
        <nav>
          <button type="button" data-set="v=how">PATH</button>
          <button type="button" data-set="v=why">三個原因</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=how">
          {" "}
          <div className="ttl">你打了指令，電腦去哪裡找？</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="c=node">打 node</button>
            <button className="chip" data-set="c=nodee">打 nodee</button>
            <button className="chip" data-set="c=new">剛裝好沒重開</button>
          </div>
          {" "}
          <div className="muted">PATH：一張「要去翻的抽屜」清單，從上往下找</div>
          {" "}
          <div className="col" data-k="grow">
            {" "}
            <div className="dr" data-k="d1">
              {"1　/opt/homebrew/bin "}
              <span data-if="c=node" className="tag g">✓ 找到 node</span>
              <span data-if="c=nodee" className="tag r">✗</span>
            </div>
            {" "}
            <div className="dr">
              {"2　/usr/local/bin "}
              <span data-if="c=nodee|new" className="tag r">✗</span>
            </div>
            {" "}
            <div className="dr">
              {"3　/usr/bin "}
              <span data-if="c=nodee|new" className="tag r">✗</span>
            </div>
            {" "}
            <div className="dr">
              {"4　/bin "}
              <span data-if="c=nodee|new" className="tag r">✗</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="code" data-if="c=node">→ 執行 /opt/homebrew/bin/node</div>
          {" "}
          <div className="code" data-if="c=nodee">zsh: command not found: nodee</div>
          {" "}
          <div className="card" data-if="c=new" data-k="new">
            終端機打開時就把 PATH 抄好了；
            <b>關掉重開</b>
            就好
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">找不到指令的三個原因</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="typo">① 打錯字</div>
            {" "}
            <div className="card" data-k="reopen">② 剛裝好、終端機還沒重開</div>
            {" "}
            <div className="card" data-k="out">
              ③ 裝了，但裝在清單外面
              <div className="muted">要把那個資料夾加進設定檔（例如 ~/.zshrc）</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">找不到指令時問三件事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="ask">打錯字？沒重開？不在 PATH 上？</div>
            {" "}
            <div className="card">
              <span className="mono">which</span>
              {"（Windows 用 "}
              <span className="mono">where</span>
              ）查指令在哪
            </div>
            {" "}
            <div className="card">
              <span className="mono">echo $PATH</span>
              {" 看清單"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=how" />
          <button data-set="hi=grow" />
          <button data-set="c=node" />
          <button data-set="hi=d1" />
          <button data-set="c=nodee" />
          <button data-set="hi=none" />
          <button data-set="c=new" />
          <button data-set="hi=new" />
          <button data-set="v=why" />
          <button data-set="hi=out" />
          <button data-set="v=end" />
          <button data-set="hi=ask" />
          <button data-set="hi=reopen" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
