// fs32-4k-cron:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "每週一的助理"
export { css, js }

export default function Fs324kCron() {
  return (
    <>
      {" "}
      <div className="page" data-v="todo" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=todo">每週要記得</button>
          <button type="button" data-set="v=week">排程</button>
          <button type="button" data-set="v=fit">適合嗎</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=todo">
          {" "}
          <div className="ttl">每週要記得的事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="pkg">看套件有沒有安全更新</div>
            {" "}
            <div className="card" data-if="n=1|2">整理上週訂單與流量</div>
            {" "}
            <div className="card" data-if="n=1|2">看客人留言有沒有沒回的</div>
            {" "}
            <div className="card" data-k="leak" data-if="n=2">
              <span className="tag r">漏了</span>
              {" 一個沒更新的套件出了安全漏洞"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=week">
          {" "}
          <div className="ttl">時間到就自己開工</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="w1" data-if="n=1|2|3">
              <b>11/3 週一 09:00</b>
              <br />
              套件 2 個可更新；訂單 +12%
            </div>
            {" "}
            <div className="card" data-k="w2" data-if="n=2|3">
              <b>11/10 週一 09:00</b>
              <br />
              1 個安全更新要處理；週三流量掉一半
            </div>
            {" "}
            <div className="card" data-k="w3" data-if="n=3">
              <b>11/17 週一 09:00</b>
              <br />
              又會準時來
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fit">
          {" "}
          <div className="ttl">排程只做「看了不會壞」的事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="yes">
              <span className="tag g">適合</span>
              {" 檢查（套件、連結、錯誤紀錄）、整理、摘要"}
            </div>
            {" "}
            <div className="card" data-k="no">
              <span className="tag r">不適合</span>
              {" 自動部署正式網站、回覆客人、付款或刪資料"}
            </div>
            {" "}
            <div className="card" data-k="fix">要動手改的：報告裡寫建議，交給你決定</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一個排程任務的三個部分</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="when">
              <b>什麼時候</b>
              ：每週一 09:00
            </div>
            {" "}
            <div className="card" data-k="what">
              <b>做什麼</b>
              ：檢查套件、整理上週數據（只讀，不改檔）
            </div>
            {" "}
            <div className="card" data-k="where">
              <b>回報到哪</b>
              ：reports/週報-日期.md，並通知我
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=todo" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=leak" />
          <button data-set="n=0" />
          <button data-set="v=week" />
          <button data-set="hi=w1" />
          <button data-set="hi=w2" />
          <button data-set="n=3" />
          <button data-set="hi=w3" />
          <button data-set="v=fit" />
          <button data-set="hi=yes" />
          <button data-set="hi=no" />
          <button data-set="hi=fix" />
          <button data-set="v=end" />
          <button data-set="hi=when" />
          <button data-set="hi=what" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
