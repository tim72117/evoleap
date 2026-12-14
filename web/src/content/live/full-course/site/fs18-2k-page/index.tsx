// fs18-2k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳單嚇一跳之前"
export { css, js }

export default function Fs182kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="azhe" data-hi="none" data-n="0" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=azhe">阿哲</button>
          <button type="button" data-set="v=meter">收費</button>
          <button type="button" data-set="v=line">預算與警示</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=azhe">
          {" "}
          <div className="ttl">阿哲的訊息</div>
          <div className="msg">救命！我的雲端帳單這個月要三千多塊😱</div>
          <div className="msg">上個月練習開了一台資料庫，練完就忘了關……</div>
          <div className="msg me" data-if="n=1|2">你沒設預算警示嗎？</div>
          <div className="msg" data-if="n=2">那是什麼？</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=meter">
          {" "}
          <div className="ttl">用多少付多少，像水錶</div>
          <div className="col t">
            <div className="card s" data-k="on">服務開著</div>
            <div className="card s" data-k="use">有人用</div>
            <div className="card s" data-k="data">資料變多</div>
            <div className="card s" data-k="sum">數字一直往上跑，月底一起結帳</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=line">
          {" "}
          <div className="ttl">預算：你畫的一條線</div>
          <div className="col t">
            <div className="card big" data-k="b">每月 NT$300</div>
            <div className="card s" data-k="a">警示：50%・90%・100% 寄信給你</div>
          </div>
          <div className="card s bad" data-k="stop" data-if="x=1" style={{ marginTop: "6px" }}>
            超過之後？只通知，
            <b>不會自動停掉服務</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">開服務之前先設好</div>
          <div className="col t">
            <div className="card " data-k="use">雲端＝用多少付多少</div>
            <div className="card " data-k="n">預算只通知，不會自動停</div>
            <div className="card " data-k="f">收到信要去看是什麼在花錢</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=sum" />
          <button data-set="v=meter" />
          <button data-set="hi=b" />
          <button data-set="v=line" />
          <button data-set="hi=a" />
          <button data-set="x=1" />
          <button data-set="hi=stop" />
          <button data-set="hi=n" />
          <button data-set="v=end" />
          <button data-set="hi=f" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
