// fs32-3k-remote:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "出門後的手機"
export { css, js }

export default function Fs323kRemote() {
  return (
    <>
      {" "}
      <div className="page" data-v="phone" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=phone">手機</button>
          <button type="button" data-set="v=flow">怎麼辦到</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=phone">
          {" "}
          <div className="ttl">AI 程式助手</div>
          {" "}
          <div className="msg" data-if="n=1|2|3|4">進度：新品 3 款已加入、測試 42 個通過。</div>
          {" "}
          <div className="msg" data-k="ask" data-if="n=2|3|4">要部署到測試網站（deploy:staging），可以嗎？</div>
          {" "}
          <div className="msg me" data-k="reply" data-if="n=3|4">可以，部署到測試網站。正式網站等我回去看過再說。</div>
          {" "}
          <div className="msg" data-k="done" data-if="n=4">已部署：staging.bakery.example，回 200。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">手機只是一個遙控器</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="pc">
              {"🖥 "}
              <b>家裡的電腦</b>
              ：檔案在這裡、指令在這裡跑
            </div>
            {" "}
            <div className="card" data-k="up" data-if="n=1|2|3">進度 → 傳到手機</div>
            {" "}
            <div className="card" data-k="ask" data-if="n=2|3">要確認時，手機出現一樣的確認提示</div>
            {" "}
            <div className="card" data-k="back" data-if="n=3">你按允許 → 傳回電腦，AI 接著做</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">手機上適合做什麼？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="note">要記得：電腦要開著、不能睡著；按允許前一樣要看清楚</div>
            {" "}
            <div className="card" data-k="ok">
              <span className="tag g">適合</span>
              {" 看進度、回答簡單確認、部署測試網站、交代小修改"}
            </div>
            {" "}
            <div className="card" data-k="no">
              <span className="tag r">回電腦再做</span>
              {" 付款、刪資料、上正式網站"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=ask" />
          <button data-set="n=3" />
          <button data-set="hi=reply" />
          <button data-set="n=4" />
          <button data-set="hi=done" />
          <button data-set="n=0" />
          <button data-set="v=flow" />
          <button data-set="hi=pc" />
          <button data-set="hi=back" />
          <button data-set="v=end" />
          <button data-set="hi=note" />
          <button data-set="hi=ok" />
          <button data-set="hi=no" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
