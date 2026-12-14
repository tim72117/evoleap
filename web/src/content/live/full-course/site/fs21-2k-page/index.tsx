// fs21-2k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網站掛了，誰會先知道？"
export { css, js }

export default function Fs212kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="boss" data-hi="none" data-d="0" data-ok="0">
        {" "}
        <nav>
          <button type="button" data-set="v=boss">早上</button>
          <button type="button" data-set="v=health">健康檢查</button>
          <button type="button" data-set="v=rule">告警</button>
          <button type="button" data-set="v=send">通知</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=boss">
          {" "}
          <div className="ttl">早上才發現</div>
          <div className="col t">
            <div className="card s bad" data-k="a">👨‍🍳 網站從半夜兩點就打不開？我現在才知道！</div>
            <div className="card s" data-k="b">😮‍💨 總不能叫我整晚盯著網站吧……</div>
            <div className="card s ok" data-k="parts">讓雲端幫你看：健康檢查・告警・通知管道</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=health">
          {" "}
          <div className="ttl">每分鐘敲一次門</div>
          <div className="card s" data-k="site" data-if="d=0">
            {"🌐 你的網站 "}
            <span className="mono">/health</span>
            {" → 200 OK ✓"}
          </div>
          <div className="card s bad" data-k="site" data-if="d=1|2">🌐 半夜 2:00 沒有回應</div>
          <div style={{ height: "6px" }} />
          <div data-if="d=0">
            <div className="col t">
              <div className="card s ok" data-k="c1">📍 檢查點・台灣　200 OK</div>
              <div className="card s ok" data-k="c2">📍 檢查點・東京　200 OK</div>
              <div className="card s ok" data-k="c3">📍 檢查點・美國　200 OK</div>
            </div>
          </div>
          <div data-if="d=1">
            <div className="col t">
              <div className="card s" data-k="c1">📍 檢查點・台灣　200 OK</div>
              <div className="card s bad" data-k="c2">📍 檢查點・東京　逾時 ✕</div>
              <div className="card s" data-k="c3">📍 檢查點・美國　200 OK</div>
            </div>
          </div>
          <div data-if="d=2">
            <div className="col t">
              <div className="card s bad" data-k="c1">📍 檢查點・台灣　逾時 ✕</div>
              <div className="card s bad" data-k="c2">📍 檢查點・東京　逾時 ✕</div>
              <div className="card s bad" data-k="c3">📍 檢查點・美國　逾時 ✕</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rule">
          {" "}
          <div className="ttl">告警：什麼時候叫你</div>
          <div className="col t">
            <div className="card s" data-k="rule">🚨 告警規則：連續 2 次失敗就通知</div>
            <div className="card s" data-k="wolf">失敗一次就叫：吵到不想看，像放羊的孩子</div>
            <div className="card s bad" data-k="fire">2 次失敗 → 觸發！</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=send">
          {" "}
          <div className="ttl">送到你看得到的地方</div>
          <div className="col t">
            <div className="card s bad" data-k="mail" data-if="ok=0">✉ Email：網站無回應</div>
            <div className="card s bad" data-k="phone" data-if="ok=0">📱 手機推播：網站無回應</div>
            <div className="card s ok" data-k="back" data-if="ok=1">📱 手機推播：已恢復 ✓</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">敲門 → 判斷 → 叫你</div>
          <div className="col t">
            <div className="card s" data-k="a">健康檢查：每分鐘敲門</div>
            <div className="card s" data-k="b">告警：決定何時叫</div>
            <div className="card s" data-k="c">通知管道：送到你看得到的地方</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">另一種設定</div>
          <div className="col t">
            <div className="card s" data-k="x">只從一個地方檢查</div>
            <div className="card s" data-k="y">失敗一次就通知</div>
            <div className="card s" data-k="z">會發生什麼事？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>很容易誤報；誤報多了，真的出事你也不想看</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=parts" />
          <button data-set="hi=c1" />
          <button data-set="v=health" />
          <button data-set="hi=site" />
          <button data-set="d=1" />
          <button data-set="hi=c2" />
          <button data-set="d=2" />
          <button data-set="hi=rule" />
          <button data-set="v=rule" />
          <button data-set="hi=wolf" />
          <button data-set="hi=fire" />
          <button data-set="v=send" />
          <button data-set="hi=phone" />
          <button data-set="ok=1" />
          <button data-set="hi=back" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
