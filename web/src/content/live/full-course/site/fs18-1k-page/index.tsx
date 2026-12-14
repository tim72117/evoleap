// fs18-1k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端的帳號、專案與帳單"
export { css, js }

export default function Fs181kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="what" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=what">雲端</button>
          <button type="button" data-set="v=layer">一層一層</button>
          <button type="button" data-set="v=free">免費額度</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=what">
          {" "}
          <div className="ttl">開一間小公司</div>
          <div className="col t">
            <div className="card s" data-k="cloud">雲端＝租一直開著的電腦和服務，用多少付多少</div>
            <div className="card s" data-k="boss">你是老闆（帳號）</div>
            <div className="card s" data-k="card">公司有一張公司卡（帳單帳戶）</div>
            <div className="card s" data-k="dept">底下分幾個部門（專案）</div>
            <div className="card s" data-k="eq">每個部門各自租設備（服務）</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=layer">
          {" "}
          <div className="ttl">帳號、帳單帳戶、專案</div>
          <div className="col t">
            <div className="card s" data-k="acc">👤 Google 帳號：你是誰</div>
            <div className="card s" data-k="bill">💳 帳單帳戶：誰付錢</div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="card s" data-k="proj">
                📁 正式網站
                <div className="muted">xiaosen-bakery-prod</div>
              </div>
              <div className="card s" data-k="proj">
                📁 練習
                <div className="muted">xiaosen-sandbox，可整個刪</div>
              </div>
            </div>
            <div className="card s" data-k="svc">服務：Cloud Run・Cloud SQL・Secret Manager</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=free">
          {" "}
          <div className="ttl">免費額度</div>
          <div className="col t">
            <div className="card s" data-k="try">新帳號試用金：有使用期限</div>
            <div className="card s" data-k="month">部分服務每月固定免費用量，超過才計費</div>
            <div className="card s" data-k="real">綁了卡，超過免費的部分就會真的扣錢</div>
            <div className="card s" data-k="budget">用任何服務之前，先設預算警示</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三個名詞</div>
          <div className="col t">
            <div className="card " data-k="a">帳號：你是誰</div>
            <div className="card " data-k="b">帳單帳戶：誰付錢</div>
            <div className="card " data-k="p">專案：裝一組服務的資料夾</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=cloud" />
          <button data-set="hi=dept" />
          <button data-set="hi=acc" />
          <button data-set="v=layer" />
          <button data-set="hi=bill" />
          <button data-set="hi=proj" />
          <button data-set="hi=svc" />
          <button data-set="hi=month" />
          <button data-set="v=free" />
          <button data-set="hi=budget" />
          <button data-set="hi=p" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
