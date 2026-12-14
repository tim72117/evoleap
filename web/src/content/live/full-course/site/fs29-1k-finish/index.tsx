// fs29-1k-finish:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "終點線"
export { css, js }

export default function Fs291kFinish() {
  return (
    <>
      {" "}
      <div className="page" data-v="say" data-hi="none" data-c="0" data-n="0" data-w="0">
        {" "}
        <nav>
          <button type="button" data-set="v=say">改好了</button>
          <button type="button" data-set="v=track">跑道</button>
          <button type="button" data-set="v=write">怎麼寫</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=say">
          {" "}
          <div className="ttl">一句「改好了」</div>
          <div className="col">
            <div className="card " data-k="a">
              <div className="msg me">訂購表單的送出按鈕壞了，幫我修好</div>
            </div>
            <div className="card " data-k="should">
              改好了！按鈕
              <b className="hl">應該</b>
              可以送出了。
            </div>
            <div className="card bad" data-k="fail" data-if="c=1">你一按，還是沒反應：表單還有第二個問題</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=track">
          {" "}
          <div className="ttl">沒有終點線 vs 畫好終點線</div>
          <div className="col">
            <div className="card " data-k="lane">
              <b>沒有終點線</b>
              ：跑到覺得差不多就停，前面還有一個坑
            </div>
            <div className="card good" data-k="f1" data-if="n=1|2|3">
              {"① "}
              <b>測試通過</b>
              ：會自己檢查程式對不對
            </div>
            <div className="card good" data-k="f2" data-if="n=2|3">
              {"② "}
              <b>截圖一致</b>
              ：拍一張畫面來比
            </div>
            <div className="card good" data-k="f3" data-if="n=3">
              {"③ "}
              <b>網址回 200</b>
              ：用 curl 敲門，門開了
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=write">
          {" "}
          <div className="ttl">好的完成條件</div>
          <div className="sub">看得到 · 量得到 · AI 自己能檢查</div>
          <div className="col">
            <div className="card bad" data-k="w1">
              <span className="muted">原本</span>
              {"　把送出按鈕修好"}
            </div>
            <div className="card good" data-k="w2">
              <span className="muted">改成</span>
              {"　把送出按鈕修好。完成條件：npm test 全部通過，而且實際按一次，看到「已送出」"}
            </div>
            <div className="card " data-k="w3" data-if="w=1">「好看一點」→ 標題字 32px、手機寬度不換行</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先說好怎樣算完成</div>
          <div className="col">
            <div className="card " data-k="e1">沒有終點線，AI 只能憑感覺停</div>
            <div className="card " data-k="e2">完成條件：看得到、量得到</div>
            <div className="card " data-k="e3">最好 AI 自己就能檢查</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">替「首頁加一個聯絡表單」寫完成條件，哪一句最好？</div>
          <div className="col">
            <div className="card " data-k="o0">做得好看一點</div>
            <div className="card " data-k="o1">npm test 通過，實際填寫送出後看到「已收到」</div>
            <div className="card " data-k="o2">做完跟我說一聲</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=should" />
          <button data-set="c=1" />
          <button data-set="hi=fail" />
          <button data-set="v=track" />
          <button data-set="hi=lane" />
          <button data-set="n=1" />
          <button data-set="hi=f1" />
          <button data-set="n=2" />
          <button data-set="hi=f2" />
          <button data-set="n=3" />
          <button data-set="hi=f3" />
          <button data-set="v=write" />
          <button data-set="hi=w2" />
          <button data-set="w=1" />
          <button data-set="hi=w3" />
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
