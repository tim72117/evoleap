// fs14-2k-loop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "先重現才修"
export { css, js }

export default function Fs142kLoop() {
  return (
    <>
      {" "}
      <div className="page" data-v="car" data-hi="none" data-n="0" data-g="0" data-s="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=car">修車廠</button>
          <button type="button" data-set="v=guess">猜著修</button>
          <button type="button" data-set="v=loop">四步</button>
          <button type="button" data-set="v=ask">先問</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=car">
          {" "}
          <div className="ttl">修車師傅為什麼要先試開一圈</div>
          <div className="msg me" data-if="n=1|2|3">車主：我的車轉彎的時候，有時候會喀喀響。</div>
          <div className="msg" data-if="n=2|3">
            師傅：我先開一圈，聽到聲音再說。
            <div className="muted">什麼情況會響？左轉還是右轉？快還是慢？</div>
          </div>
          <div className="msg" data-k="found" data-if="n=3">師傅：左轉、慢慢開才會響。修好了，我照一樣的路線再開一圈給你聽。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">不好的修法：猜著修</div>
          <div className="col">
            <div className="card">「應該是這裡吧」</div>
            <div className="card">改一改</div>
            <div className="card" data-if="g=1|2">「修好了！」</div>
            <div className="card" data-k="bad" data-if="g=2">
              客人回報：
              <b>還是壞的</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=loop">
          {" "}
          <div className="ttl">好的修法</div>
          <div className="col">
            <div className="card" data-k="s1" data-if="s=1|2|3|4">
              <b>① 重現</b>
              <div className="muted">照步驟，讓問題在你面前再發生一次</div>
            </div>
            <div className="card" data-k="s2" data-if="s=2|3|4">
              <b>② 找原因</b>
              <div className="muted">看錯誤訊息、看紀錄，一次縮小一點範圍</div>
            </div>
            <div className="card" data-k="s3" data-if="s=3|4">
              <b>③ 修</b>
              <div className="muted">只改找到的原因</div>
            </div>
            <div className="card" data-k="s4" data-if="s=4">
              <b>④ 再重現一次</b>
              <div className="muted">同樣的步驟，問題不見了才算修好</div>
            </div>
            <div className="card" data-k="test" data-if="t=1">重現步驟寫下來 = 之後的自動測試</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ask">
          {" "}
          <div className="ttl">客人說：「購物車數量有時會變怪」</div>
          <div className="col">
            <div className="card" data-k="q1">做了什麼？（按了哪些按鈕）</div>
            <div className="card" data-k="q2">在哪個裝置？（手機還是電腦）</div>
            <div className="card" data-k="q3">預期是什麼？實際看到什麼？</div>
            <div className="card" data-k="no">還沒看過它壞，就先別改</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">偵錯的四步</div>
          <div className="card" data-k="all">
            <div className="big">重現 → 找原因 → 修 → 再重現</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=car" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=found" />
          <button data-set="v=guess" />
          <button data-set="g=1" />
          <button data-set="g=2" />
          <button data-set="hi=bad" />
          <button data-set="v=loop" />
          <button data-set="s=1" />
          <button data-set="hi=s1" />
          <button data-set="s=2" />
          <button data-set="hi=s2" />
          <button data-set="s=3" />
          <button data-set="hi=s3" />
          <button data-set="s=4" />
          <button data-set="hi=s4" />
          <button data-set="t=1" />
          <button data-set="hi=test" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="v=ask" />
          <button data-set="hi=q1" />
          <button data-set="hi=no" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
