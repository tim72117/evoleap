// fs30-2k-roads:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "大任務的兩條路"
export { css, js }

export default function Fs302kRoads() {
  return (
    <>
      {" "}
      <div className="page" data-v="reno" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=reno">裝潢</button>
          <button type="button" data-set="v=roads">兩條路</button>
          <button type="button" data-set="v=mode">規劃模式</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=reno">
          {" "}
          <div className="ttl">重新裝潢廚房</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3|4">屋主：廚房幫我弄大一點</div>
          {" "}
          <div className="msg" data-k="wall" data-if="n=2|3|4">師傅：好！牆已經打掉了！</div>
          {" "}
          <div className="msg me" data-if="n=3|4">屋主：等等！那面牆後面是我的書房……</div>
          {" "}
          <div className="msg" data-k="plan" data-if="n=4">師傅：下次我先畫設計圖給你看。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=roads">
          {" "}
          <div className="ttl">大任務的兩條路</div>
          {" "}
          <div className="sub">任務：讓客人訂購時可以選取貨時段</div>
          {" "}
          <div className="card" data-k="a">
            <span className="tag r">直接動手</span>
            {" "}
            <div data-if="n=1|2|3|4|5">改了 6 個檔 → 才發現時段只要上午、下午</div>
            <div data-if="n=2|3|4|5">再改 4 個檔 → 又發現不想新增資料表</div>
            <b data-if="n=2|3|4|5">回頭 2 次，改了 14 個檔</b>
          </div>
          {" "}
          <div className="card" data-k="b" style={{ marginTop: "8px" }}>
            <span className="tag g">先看方案</span>
            {" "}
            <div data-if="n=3|4|5">1. 出方案（只寫，不改檔）</div>
            <div data-if="n=4|5">2. 你改方案：上午下午就好、不加資料表</div>
            <div data-if="n=5">3. 照方案執行，回頭 0 次，改 4 個檔</div>
          </div>
          {" "}
          <div className="card big" data-k="note" data-if="n=5">改方案一句話 ＜ 改程式十個檔</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mode">
          {" "}
          <div className="ttl">看方案時看四件事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="m">
              <span className="tag ">規劃模式</span>
              {" AI 只能讀檔、寫方案，不能改任何東西"}
            </div>
            {" "}
            <div className="card" data-k="f1">1. 要改哪些檔案、各改什麼</div>
            {" "}
            <div className="card" data-k="f2">2. 分幾步做，先做哪一步</div>
            {" "}
            <div className="card" data-k="f3">3. 它不確定、想問你的問題</div>
            {" "}
            <div className="card" data-k="f4">4. 怎麼驗證做好了</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">什麼時候先看方案？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="s1">會改三個以上的檔案</div>
            {" "}
            <div className="card" data-k="s2">會動到資料</div>
            {" "}
            <div className="card" data-k="s3">你自己也還沒想清楚</div>
            {" "}
          </div>
          {" "}
          <div className="muted">小修改不用這麼麻煩</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=wall" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=plan" />
          <button data-set="n=0" />
          <button data-set="v=roads" />
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="n=5" />
          <button data-set="hi=note" />
          <button data-set="v=mode" />
          <button data-set="hi=m" />
          <button data-set="hi=f1" />
          <button data-set="hi=f2" />
          <button data-set="hi=f3" />
          <button data-set="v=end" />
          <button data-set="hi=s1" />
          <button data-set="hi=s2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
