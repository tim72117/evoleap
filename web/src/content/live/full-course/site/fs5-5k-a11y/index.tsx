// fs5-5k-a11y:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "讓每個人都能用你的網頁"
export { css, js }

export default function Fs55kA11y() {
  return (
    <>
      {" "}
      <div className="page" data-v="who" data-hi="none" data-n="1" data-t="0" data-lg="zh">
        {" "}
        <nav>
          <button type="button" data-set="v=who">四位訪客</button>
          <button type="button" data-set="v=alt">替代文字</button>
          <button type="button" data-set="v=contrast">對比</button>
          <button type="button" data-set="v=keys">鍵盤</button>
          <button type="button" data-set="v=i18n">語系檔</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=who">
          {" "}
          <div className="ttl">四位訪客</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="ming">
              <b>阿明</b>
              ：我眼睛看不見，用螢幕閱讀器「聽」網頁。
            </div>
            {" "}
            <div className="card" data-k="chen" data-if="n=2|3|4">
              <b>陳阿姨</b>
              ：淺灰色的字，我戴老花眼鏡也看不清楚。
            </div>
            {" "}
            <div className="card" data-k="hua" data-if="n=3|4">
              <b>小華</b>
              ：我手受傷了，只能用鍵盤的 Tab 鍵一格一格跳。
            </div>
            {" "}
            <div className="card" data-k="emma" data-if="n=4">
              <b>Emma</b>
              : I want to join the baking class, but I can't read Chinese.
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=alt">
          {" "}
          <div className="ttl">看不到圖，聽到什麼</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="bad">
              <div className="code">{"<img src=\"IMG_2034.jpg\">"}</div>
              念出來：「圖片。IMG 2034 點 jpg。」
            </div>
            {" "}
            <div className="card" data-k="good">
              <div className="code">{"<img src=\"IMG_2034.jpg\"\n  alt=\"林小安在廚房烤司康\">"}</div>
              念出來：「圖片：林小安在廚房烤司康。」
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=contrast">
          {" "}
          <div className="ttl">字和背景要差得夠多</div>
          {" "}
          <div className="row">
            <div className="card" data-k="low">
              <div style={{ color: "#b4b8bd" }}>每週六上午十點開課</div>
              <div className="muted">2.0 : 1　不及格</div>
            </div>
            <div className="card" data-k="ok">
              <div style={{ color: "#4b5058" }}>每週六上午十點開課</div>
              <div className="muted">9.1 : 1　通過</div>
            </div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>一般文字至少要 4.5 : 1</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=keys">
          {" "}
          <div className="ttl">只用 Tab 鍵，在哪裡？</div>
          {" "}
          <div className="muted">沒有焦點框</div>
          <div className="chips">
            <span className="chip">關於我</span>
            <span className="chip">作品</span>
            <span className="chip">送出</span>
          </div>
          {" "}
          <div className="muted">有焦點框</div>
          <div className="chips" data-k="ring">
            <span className="chip t1">關於我</span>
            <span className="chip t2">作品</span>
            <span className="chip t3">送出</span>
          </div>
          {" "}
          <button className="chip" data-set="t=1">按 Tab</button>
          {" "}
          <div hidden>
            <button data-set="t=2" />
            <button data-set="t=3" />
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=i18n">
          {" "}
          <div className="code" data-k="tpl">{"頁面：<h1>{{name}}</h1>  <button>{{hi}}</button>"}</div>
          {" "}
          <div className="row" style={{ margin: "8px 0" }} data-k="files">
            <div className="card mono">
              zh-TW.json
              <br />
              name: 林小安
              <br />
              hi: 打個招呼
            </div>
            <div className="card mono">
              en.json
              <br />
              name: Lin Hsiao-an
              <br />
              hi: Say hi
            </div>
          </div>
          {" "}
          <div className="card big" data-k="out">
            <span data-if="lg=zh">林小安　［打個招呼］</span>
            <span data-if="lg=en">Lin Hsiao-an　［Say hi］</span>
          </div>
          {" "}
          <button className="chip" data-set="lg=en" style={{ marginTop: "8px" }}>English</button>
          {" "}
          <button className="chip" data-set="lg=zh">中文</button>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">每個人都能用</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="alt">圖片有 alt</div>
            {" "}
            <div className="card" data-k="con">字和背景對比夠</div>
            {" "}
            <div className="card" data-k="focus">鍵盤看得到焦點框</div>
            {" "}
            <div className="card" data-k="lang">文字抽進語系檔</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=ming" />
          <button data-set="v=alt" />
          <button data-set="hi=bad" />
          <button data-set="hi=good" />
          <button data-set="v=who" />
          <button data-set="n=2" />
          <button data-set="hi=chen" />
          <button data-set="v=contrast" />
          <button data-set="hi=low" />
          <button data-set="n=3" />
          <button data-set="hi=hua" />
          <button data-set="v=keys" />
          <button data-set="t=1" />
          <button data-set="t=2" />
          <button data-set="t=3" />
          <button data-set="hi=ring" />
          <button data-set="n=4" />
          <button data-set="hi=emma" />
          <button data-set="v=i18n" />
          <button data-set="hi=tpl" />
          <button data-set="hi=files" />
          <button data-set="lg=en" />
          <button data-set="hi=out" />
          <button data-set="v=end" />
          <button data-set="hi=focus" />
          <button data-set="hi=alt" />
          <button data-set="hi=lang" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
