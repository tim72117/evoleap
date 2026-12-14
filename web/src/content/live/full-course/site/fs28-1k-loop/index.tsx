// fs28-1k-loop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "給 AI 一雙眼睛"
export { css, js }

export default function Fs281kLoop() {
  return (
    <>
      {" "}
      <div className="page" data-v="call" data-hi="none" data-c="1" data-g="0" data-e="0">
        {" "}
        <nav>
          <button type="button" data-set="v=call">電話</button>
          <button type="button" data-set="v=guess">只能猜</button>
          <button type="button" data-set="v=see">自己看</button>
          <button type="button" data-set="v=eyes">眼睛</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=call">
          {" "}
          <div className="ttl">隔著電話修電腦</div>
          <div className="msg" data-k="m1">媽媽：那個藍色的按鈕不見了啦</div>
          <div className="msg me" data-if="c=2|3">哪一個藍色的？上面還是下面？</div>
          <div className="msg" data-if="c=3" data-k="m3">媽媽：就……下面那個？還是左邊？</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">看不到畫面</div>
          <div className="sub">你：「手機上預約按鈕怪怪的」</div>
          <div className="col">
            <div className="card " data-k="g1" data-if="g=1|2">AI 猜：是顏色？是被擋住？是太小？</div>
            <div className="card bad" data-k="g2" data-if="g=2">三個地方都改了，問題還在，還改壞別的</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=see">
          {" "}
          <div className="ttl">給它瀏覽器工具</div>
          <div className="sub">讓 AI 自己開網頁、點按鈕、截圖</div>
          <div className="col">
            <div className="card " data-k="s1" data-if="e=1|2|3|4">1 打開你的網頁，寬度調成手機</div>
            <div className="card " data-k="s2" data-if="e=2|3|4">2 自己截圖</div>
            <div className="card " data-k="s3" data-if="e=3|4">3 看出來了：按鈕被 Cookie 提示蓋住</div>
            <div className="card good" data-k="s4" data-if="e=4">
              4 修改後，
              <b>再截一次</b>
              確認
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=eyes">
          {" "}
          <div className="ttl">常見的「眼睛」</div>
          <div className="col">
            <div className="card " data-k="y1">瀏覽器自動化工具（例如 Playwright）</div>
            <div className="card " data-k="y2">裝在你瀏覽器上的擴充功能</div>
            <div className="card " data-k="y3">AI 工具內建的預覽視窗</div>
            <div className="card " data-k="y4">
              重點：AI 能不能
              <b>自己看到結果</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">看不到，只能猜</div>
          <div className="col">
            <div className="card " data-k="e1">看不到畫面，AI 只能猜</div>
            <div className="card " data-k="e2">給它瀏覽器工具，讓它自己看</div>
            <div className="card " data-k="e3">修完要它截圖確認</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 改完畫面說「已修好」，你最該接著說什麼？</div>
          <div className="col">
            <div className="card " data-k="o0">謝謝！</div>
            <div className="card " data-k="o1">請你開瀏覽器截圖確認</div>
            <div className="card " data-k="o2">那再把按鈕改大一點</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=m1" />
          <button data-set="c=2" />
          <button data-set="c=3" />
          <button data-set="hi=m3" />
          <button data-set="v=guess" />
          <button data-set="g=1" />
          <button data-set="hi=g1" />
          <button data-set="g=2" />
          <button data-set="hi=g2" />
          <button data-set="v=see" />
          <button data-set="e=1" />
          <button data-set="hi=s1" />
          <button data-set="e=2" />
          <button data-set="hi=s2" />
          <button data-set="e=3" />
          <button data-set="hi=s3" />
          <button data-set="e=4" />
          <button data-set="hi=s4" />
          <button data-set="v=eyes" />
          <button data-set="hi=y4" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
