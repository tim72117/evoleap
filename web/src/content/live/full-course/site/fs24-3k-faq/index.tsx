// fs24-3k-faq:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "客服信與常見問題"
export { css, js }

export default function Fs243kFaq() {
  return (
    <>
      {" "}
      <div className="page" data-v="inbox" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=inbox">客服信箱</button>
          <button type="button" data-set="v=faq">常見問題頁</button>
          <button type="button" data-set="v=tpl">回覆範本</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=inbox">
          {" "}
          <div className="sub">某一天早上</div>
          <div className="msg" data-k="time">
            <span className="muted">陳小姐</span>
            <br />
            請問幾點可以去拿蛋糕？
          </div>
          <div className="msg" data-k="">
            <span className="muted">黃先生</span>
            <br />
            可以寄到台中嗎？
          </div>
          <div className="msg" data-k="">
            <span className="muted">林小姐</span>
            <br />
            我訂了週六，可以改週日嗎？
          </div>
          <div className="msg" data-k="time">
            <span className="muted">張先生</span>
            <br />
            取貨時間是幾點到幾點？
          </div>
          <div className="msg" data-k="time">
            <span className="muted">吳小姐</span>
            <br />
            下午五點還能取貨嗎？
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=faq">
          {" "}
          <div className="chips" data-k="group">
            <span className="tag">取貨</span>
            <span className="tag">宅配</span>
            <span className="tag">付款與退款</span>
          </div>
          {" "}
          <div className="card" data-k="q1">
            <b>可以幾點取貨？</b>
            <br />
            <span data-k="first">每天 10:00–19:00。</span>
            <br />
            <span className="muted">預約時段前後 30 分鐘內都可以來</span>
          </div>
          {" "}
          <div className="card mt" data-k="q4">
            <b>取消訂單可以退款嗎？</b>
            <br />
            取貨日 2 天前取消，全額退款；之後因已備料，恕無法退款
          </div>
          {" "}
          <div className="card mt" data-k="ship">該放哪些？不是你猜的，是客服信裡問最多的</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tpl">
          {" "}
          <div className="col">
            <div className="card" data-k="t1">
              {"① "}
              <span className="var">陳小姐</span>
              您好，謝謝您訂購
              <span className="var">草莓蛋糕</span>
              ！
            </div>
            {" "}
            <div className="card" data-k="t2">② 可以改日期的。取貨日前一天 18:00 前，到「我的訂單」按「改日期」</div>
            {" "}
            <div className="card" data-k="t3">
              ③ 時間已過的話，回信告訴我們想改的
              <span className="var">日期</span>
              ，我們盡量安排
            </div>
            {" "}
            <div className="card" data-k="t4">④ 小森烘焙 客服 小林</div>
          </div>
          {" "}
          <div className="muted mt" data-k="var">藍色字是每次要換的地方</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">問最多的寫成頁面，回最多的寫成範本</div>
          {" "}
          <div className="col">
            <div className="card">用客人的說法問 · 第一句就回答 · 條件寫具體 · 送出前自己讀過</div>
            {" "}
            <div className="card" data-k="hw">
              <b>換你收集來信</b>
              <br />
              匯出最近一個月的客服信到專案的 inbox 資料夾，先拿掉電話、地址
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=time" />
          <button data-set="v=faq" />
          <button data-set="hi=group" />
          <button data-set="hi=q1" />
          <button data-set="hi=first" />
          <button data-set="hi=q4" />
          <button data-set="hi=ship" />
          <button data-set="v=tpl" />
          <button data-set="hi=t1" />
          <button data-set="hi=t2" />
          <button data-set="hi=t3" />
          <button data-set="hi=t4" />
          <button data-set="hi=var" />
          <button data-set="v=end" />
          <button data-set="hi=hw" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
