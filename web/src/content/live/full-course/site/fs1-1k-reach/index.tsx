// fs1-1k-reach:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 碰得到哪裡"
export { css, js }

export default function Fs11kReach() {
  return (
    <>
      {" "}
      <div className="page" data-v="story" data-hi="none" data-n="0" data-m="none">
        {" "}
        <nav>
          <button type="button" data-set="v=story">小安</button>
          <button type="button" data-set="v=reach">三種助手</button>
          <button type="button" data-set="v=pipe">比喻</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=story">
          {" "}
          <div className="ttl">小安的按鈕壞了</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3">我的網頁按鈕按了沒反應。</div>
          {" "}
          <div className="msg" data-if="n=2|3">請把程式碼貼上來。</div>
          {" "}
          <div className="msg me" data-if="n=3">可是我也不知道該貼哪一段啊。</div>
          {" "}
          <div className="card" data-k="blind" data-if="n=3">
            <b>AI 看不到小安的電腦</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=reach">
          {" "}
          <div className="ttl">AI 碰得到你電腦的哪裡？</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="m=chat">聊天視窗</button>
            <button className="chip" data-set="m=editor">編輯器裡的助手</button>
            <button className="chip" data-set="m=agent">終端機代理</button>
          </div>
          {" "}
          <div className="pc">
            {" "}
            <div className="card zone z-folder" data-k="folder">
              <b>專案資料夾</b>
              <div className="mono">
                index.html
                <br />
                style.css
                <br />
                app.js
                <br />
                package.json
              </div>
            </div>
            {" "}
            <div className="col">
              {" "}
              <div className="card zone z-editor" data-k="editor">
                <b>編輯器：正在開的檔案</b>
                <div className="mono">{"<h1>小森烘焙</h1>"}</div>
              </div>
              {" "}
              <div className="card zone z-term" data-k="term">
                <b>終端機：執行指令</b>
                <div className="mono">
                  npm test
                  <br />
                  ✓ 12 passed
                </div>
              </div>
              {" "}
              <div className="card zone z-paste" data-k="paste">
                <b>你貼上去的那一段</b>
                <div className="mono">{"<p>今日麵包…</p>"}</div>
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="card legend" data-if="m=none">先選一種助手</div>
          {" "}
          <div className="card legend" data-if="m=chat">
            <b>聊天視窗</b>
            ：只看得到你貼上的；答案要自己搬進檔案。
          </div>
          {" "}
          <div className="card legend" data-if="m=editor">
            <b>編輯器裡的助手</b>
            ：看得到你開著的檔案，邊寫邊幫你補。
          </div>
          {" "}
          <div className="card legend" data-if="m=agent">
            <b>終端機代理</b>
            ：看得到整個專案，能改檔、執行指令、看結果再修。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pipe">
          {" "}
          <div className="ttl">像請人來修水管</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="phone">
              <span className="tag">聊天視窗</span>
              <div className="big">電話裡教你怎麼修</div>
            </div>
            {" "}
            <div className="card" data-k="tap">
              <span className="tag y">編輯器助手</span>
              <div className="big">站在一個水龍頭旁邊</div>
            </div>
            {" "}
            <div className="card" data-k="door">
              <span className="tag g">終端機代理</span>
              <div className="big">進門來修，動手前先問你</div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">AI 看得到多少，就幫得了多少</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="ask">
              {"問概念 → "}
              <b>聊天視窗</b>
              就夠
            </div>
            {" "}
            <div className="card" data-k="do">
              要它真的把事情做完 → 用看得到整個專案的
              <b>代理</b>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=blind" />
          <button data-set="v=reach" />
          <button data-set="m=chat" />
          <button data-set="hi=paste" />
          <button data-set="m=editor" />
          <button data-set="hi=none" />
          <button data-set="hi=editor" />
          <button data-set="m=agent" />
          <button data-set="hi=folder" />
          <button data-set="hi=term" />
          <button data-set="v=pipe" />
          <button data-set="hi=phone" />
          <button data-set="hi=tap" />
          <button data-set="hi=door" />
          <button data-set="v=end" />
          <button data-set="hi=do" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
