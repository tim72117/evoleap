// fs29-4k-stuck:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 卡住時"
export { css, js }

export default function Fs294kStuck() {
  return (
    <>
      {" "}
      <div className="page" data-v="mud" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=mud">比喻</button>
          <button type="button" data-set="v=tries">重試</button>
          <button type="button" data-set="v=sign">訊號</button>
          <button type="button" data-set="v=stop">停下來</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=mud">
          {" "}
          <div className="ttl">車子陷在泥裡</div>
          <div className="col">
            <div className="card " data-k="m1">輪子一直轉，油門踩越大力，陷得越深</div>
            <div className="card " data-k="m2">該停下來，下車看看輪子底下是什麼</div>
            <div className="card " data-k="m3">AI 也會空轉：看起來很忙，其實原地打轉</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tries">
          {" "}
          <div className="ttl">手機版選單按鈕點了沒反應</div>
          <div className="col">
            <div className="card bad" data-k="t1" data-if="n=1|2|3|4">
              <b>第 1 次</b>
              {"　z-index 調高 · 3 行"}
            </div>
            <div className="card bad" data-k="t2" data-if="n=2|3|4">
              <b>第 2 次</b>
              {"　z-index 再調高 · 6 行"}
            </div>
            <div className="card bad" data-k="t3" data-if="n=3|4">
              <b>第 3 次</b>
              {"　z-index 9999，再改定位 · 28 行"}
            </div>
            <div className="card bad" data-k="t4" data-if="n=4">
              <b>第 4 次</b>
              {"　重寫整個頁首，多壞一個地方 · 140 行"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sign">
          {" "}
          <div className="ttl">三個卡住的訊號</div>
          <div className="col">
            <div className="card " data-k="s1">① 一直重試同一招（只是換數字）</div>
            <div className="card " data-k="s2">② 越改越多，開始改壞別的地方</div>
            <div className="card " data-k="s3">③ 開始說「應該」「再試試看」：它沒把握</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=stop">
          {" "}
          <div className="ttl">叫它停，然後</div>
          <div className="col">
            <div className="card " data-k="p1">1 停：不要再改了</div>
            <div className="card " data-k="p2">2 整理：知道什麼？不知道什麼？</div>
            <div className="card " data-k="p3">3 換方法：先找證據，不要猜</div>
            <div className="card " data-k="p4">4 縮小：做只留按鈕的最小例子</div>
            <div className="card " data-k="p5">5 還是不行：寫摘要，開新對話</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">油門別再踩了</div>
          <div className="col">
            <div className="card bad" data-k="e1">
              <span className="muted">別說</span>
              「還是不行，再試試看」
            </div>
            <div className="card good" data-k="e2">
              <span className="muted">改說</span>
              「先停下來，不要再改檔案。列出已確定和不確定的事，提一個不一樣的方法，先找證據」
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 改了兩次 CSS 都沒修好，第三次又說「我再調整一下樣式」。你要說什麼？</div>
          <div className="col">
            <div className="card " data-k="o0">好，再試一次</div>
            <div className="card " data-k="o1">先停下來，列出確定和不確定的事，換個方法找證據</div>
            <div className="card " data-k="o2">乾脆整個頁首重寫</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=m2" />
          <button data-set="hi=m3" />
          <button data-set="v=tries" />
          <button data-set="n=1" />
          <button data-set="hi=t1" />
          <button data-set="n=2" />
          <button data-set="hi=t2" />
          <button data-set="n=3" />
          <button data-set="hi=t3" />
          <button data-set="n=4" />
          <button data-set="hi=t4" />
          <button data-set="v=sign" />
          <button data-set="hi=s1" />
          <button data-set="hi=s2" />
          <button data-set="hi=s3" />
          <button data-set="v=stop" />
          <button data-set="hi=p2" />
          <button data-set="hi=p5" />
          <button data-set="v=end" />
          <button data-set="hi=e2" />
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
