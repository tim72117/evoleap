// fs29-2k-cycle:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "紅燈、綠燈"
export { css, js }

export default function Fs292kCycle() {
  return (
    <>
      {" "}
      <div className="page" data-v="msg" data-hi="none" data-r="0" data-t="0" data-n="0" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=msg">客人訊息</button>
          <button type="button" data-set="v=code">測試</button>
          <button type="button" data-set="v=cycle">紅與綠</button>
          <button type="button" data-set="v=why">為什麼</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=msg">
          {" "}
          <div className="ttl">客人的訊息</div>
          <div className="msg" data-k="c1">客人：我買了 1200 元，網站寫滿 1000 免運，怎麼還收我 60？</div>
          <div className="msg me" data-if="r=1">不好意思！我馬上請人修</div>
          <div className="card " data-k="q" data-if="r=1">怎麼確定真的修好了？下次改程式會不會又壞掉？</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=code">
          {" "}
          <div className="ttl">測試長什麼樣子</div>
          <div className="col">
            <div className="card " data-k="src">
              <div className="code">{"// shipping.js\nexport function shipping(total) {\n  return 60\n}"}</div>
            </div>
            <div className="card " data-k="test" data-if="t=1">
              <div className="code">{"// shipping.test.js\ntest('滿 1000 免運', () => {\n  expect(shipping(1200)).toBe(0)\n})"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cycle">
          {" "}
          <div className="ttl">先紅燈，再修到綠燈</div>
          <div className="grid">
            <div className="card " data-k="s1" data-if="n=1|2|3|4">
              <b>1 寫測試</b>
              <div className="muted">買 1200 → 運費 0</div>
            </div>
            <div className="card bad" data-k="s2" data-if="n=2|3|4">
              <b>2 跑：紅燈</b>
              <div className="muted">拿到 60，不是 0</div>
            </div>
            <div className="card " data-k="s3" data-if="n=3|4">
              <b>3 改程式</b>
              <div className="muted">滿 1000 運費 = 0</div>
            </div>
            <div className="card good" data-k="s4" data-if="n=4">
              <b>4 再跑：綠燈</b>
              <div className="muted">舊測試也全綠</div>
            </div>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card " data-k="why" data-if="n=4">紅燈抓得到、綠燈修好了、以後會守著</div>
          <div className="card " data-k="fake" data-if="x=1">一開始就綠燈？像沒裝電池的煙霧偵測器</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=why">
          {" "}
          <div className="ttl">為什麼這招跟 AI 特別合？</div>
          <div className="col">
            <div className="card " data-k="a1">AI 改錯的時候，你常常看不出來</div>
            <div className="card " data-k="a2">但測試看得出來</div>
            <div className="card " data-k="a3">先亮紅燈 = 先架好警報器</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先紅才算數</div>
          <div className="col">
            <div className="card " data-k="e1">先寫測試，看它失敗</div>
            <div className="card " data-k="e2">改程式到通過</div>
            <div className="card " data-k="e3">一開始就綠燈：可能沒測到</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 寫好測試，還沒改任何程式，第一次跑就全部通過。你怎麼辦？</div>
          <div className="col">
            <div className="card " data-k="o0">太好了，問題自己好了</div>
            <div className="card " data-k="o1">請 AI 先改測試讓它會失敗，再開始修</div>
            <div className="card " data-k="o2">直接開始改程式</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=c1" />
          <button data-set="r=1" />
          <button data-set="hi=q" />
          <button data-set="v=code" />
          <button data-set="hi=src" />
          <button data-set="t=1" />
          <button data-set="hi=test" />
          <button data-set="v=cycle" />
          <button data-set="n=1" />
          <button data-set="hi=s1" />
          <button data-set="n=2" />
          <button data-set="hi=s2" />
          <button data-set="n=3" />
          <button data-set="hi=s3" />
          <button data-set="n=4" />
          <button data-set="hi=s4" />
          <button data-set="x=1" />
          <button data-set="hi=fake" />
          <button data-set="v=why" />
          <button data-set="hi=a3" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
