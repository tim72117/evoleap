// fs24-1k-four:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "隱私權政策的四個問題"
export { css, js }

export default function Fs241kFour() {
  return (
    <>
      {" "}
      <div className="page" data-v="copy" data-hi="none" data-a="0" data-b="0" data-o1="0" data-o2="0" data-o3="0" data-o4="0">
        {" "}
        <nav>
          <button type="button" data-set="v=copy">可以照抄嗎</button>
          <button type="button" data-set="v=four">四個問題</button>
          <button type="button" data-set="v=terms">服務條款</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=copy">
          {" "}
          <div className="msg me">我直接複製別的網站的隱私權政策，改一下店名，可以嗎？</div>
          {" "}
          <div className="msg" data-if="a=1">可以參考格式，但內容不能照抄。別人收集的資料、用的服務、保存的時間都和你不一樣。</div>
          {" "}
          <div className="card" data-k="real" data-if="a=1">寫了你沒做的事，或漏了你真的在做的事，都是問題</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=four">
          {" "}
          <div className="sub">小森烘焙的例子（點卡片翻開）</div>
          <div className="g2">
            <button type="button" className="card q4" data-k="c1" data-set="o1=1">
              <b>1. 收集什麼</b>
              <span data-if="o1=1">
                <br />
                會員資料、訂單、瀏覽紀錄、錯誤回報
                <br />
                <span className="tag y">含 GA4、錯誤追蹤</span>
              </span>
            </button>
            <button type="button" className="card q4" data-k="c2" data-set="o2=1">
              <b>2. 為什麼收</b>
              <span data-if="o2=1">
                <br />
                電話：取貨聯絡
                <br />
                地址：宅配
                <br />
                造訪紀錄：改善網站
              </span>
            </button>
            <button type="button" className="card q4" data-k="c3" data-set="o3=1">
              <b>3. 存多久</b>
              <span data-if="o3=1">
                <br />
                訂單：依稅法保留
                <br />
                造訪紀錄：14 個月
                <br />
                備份：7 天
              </span>
            </button>
            <button type="button" className="card q4" data-k="c4" data-set="o4=1">
              <b>4. 怎麼刪</b>
              <span data-if="o4=1">
                <br />
                寫信到哪裡
                <br />
                多久內處理
                <br />
                30 天內刪除
              </span>
            </button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=terms">
          {" "}
          <div className="ttl">服務條款是另一份</div>
          {" "}
          <div className="col">
            <div className="card" data-k="pp">
              <span className="tag">隱私權政策</span>
              <br />
              你怎麼對待客人的資料
            </div>
            {" "}
            <div className="card" data-k="tos">
              <span className="tag y">服務條款</span>
              <br />
              使用網站的規則：訂購、付款、取消、退款、責任範圍
            </div>
            {" "}
            <div className="card" data-k="you" data-if="b=1">
              <b>AI 可以起草，你要負責</b>
              <br />
              AI 能讀程式找出收集了什麼、起草文字；它不是律師，內容與法律責任要你確認，必要時請教專業的人
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">寫你真的做的事</div>
          {" "}
          <div className="col">
            <div className="card">收集什麼 · 為什麼 · 存多久 · 怎麼刪</div>
            {" "}
            <div className="card" data-k="hw">
              <b>換你列列看</b>
              <br />
              不看程式，憑記憶列出你的網站收集了哪些資料
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="a=1" />
          <button data-set="hi=real" />
          <button data-set="v=four" />
          <button data-set="o1=1" />
          <button data-set="hi=c1" />
          <button data-set="o2=1" />
          <button data-set="hi=c2" />
          <button data-set="o3=1" />
          <button data-set="hi=c3" />
          <button data-set="o4=1" />
          <button data-set="hi=c4" />
          <button data-set="v=terms" />
          <button data-set="hi=tos" />
          <button data-set="b=1" />
          <button data-set="hi=you" />
          <button data-set="v=end" />
          <button data-set="hi=hw" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
