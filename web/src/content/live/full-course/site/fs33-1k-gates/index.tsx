// fs33-1k-gates:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "要先問你的四道門"
export { css, js }

export default function Fs331kGates() {
  return (
    <>
      {" "}
      <div className="page" data-v="story" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=story">故事</button>
          <button type="button" data-set="v=gates">四道門</button>
          <button type="button" data-set="v=modes">權限模式</button>
        </nav>
        {" "}
        <section data-if="v=story">
          {" "}
          <div className="ttl">小森烘焙・官方帳號</div>
          {" "}
          <div className="msg me" data-k="sent" data-if="n=1|2|3">週年慶！全部商品一折，今天限定！</div>
          {" "}
          <div className="msg" data-if="n=2|3">客人甲：真的嗎？我要訂十個蛋糕！</div>
          {" "}
          <div className="msg" data-if="n=2|3">客人乙：一折？幫我留二十個</div>
          {" "}
          <div className="card" data-k="boss" data-if="n=3">老闆：我只說「準備」，沒說要發出去啊……而且是九折！</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=gates">
          {" "}
          <div className="ttl">碰到這四道門，先問你</div>
          {" "}
          <div className="card" data-k="free">讀檔、改程式、跑測試：可以放手</div>
          {" "}
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: "8px" }}>
            {" "}
            <div className="card" data-k="g1">
              {"🚪 "}
              <b>付款</b>
              <div className="muted">花錢、升級、退款</div>
            </div>
            {" "}
            <div className="card" data-k="g2">
              {"🚪 "}
              <b>刪除資料</b>
              <div className="muted">刪檔、清資料表</div>
            </div>
            {" "}
            <div className="card" data-k="g3">
              {"🚪 "}
              <b>正式資料庫</b>
              <div className="muted">客人真的資料</div>
            </div>
            {" "}
            <div className="card" data-k="g4">
              {"🚪 "}
              <b>對外發送</b>
              <div className="muted">寄信、發文、通知</div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="card" data-k="common" style={{ marginTop: "8px" }}>收不回來、或會影響別人 → 先問</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=modes">
          {" "}
          <div className="ttl">AI 什麼時候停下來問你</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="m1">
              <b>每次問</b>
              ：每個改檔、指令都先問
            </div>
            {" "}
            <div className="card" data-k="m2">
              <b>只出方案</b>
              ：先寫計畫，不動手
            </div>
            {" "}
            <div className="card" data-k="m3">
              <b>自動改檔</b>
              ：改檔不問，指令照樣問
            </div>
            {" "}
            <div className="card" data-k="m4">
              <b>全自動</b>
              ：大多不問，危險的事仍會攔下
            </div>
            {" "}
            <div className="card" data-k="rule">放手做的事要能改回來；改不回來的一定先問</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=sent" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=boss" />
          <button data-set="v=gates" />
          <button data-set="hi=free" />
          <button data-set="hi=g1" />
          <button data-set="hi=g2" />
          <button data-set="hi=g3" />
          <button data-set="hi=g4" />
          <button data-set="hi=common" />
          <button data-set="v=modes" />
          <button data-set="hi=m1" />
          <button data-set="hi=m4" />
          <button data-set="hi=m3" />
          <button data-set="hi=rule" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
