// fs28-5k-cutoff:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "AI 的知識截止日"
export { css, js }

export default function Fs285kCutoff() {
  return (
    <>
      {" "}
      <div className="page" data-v="time" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=time">時間線</button>
          <button type="button" data-set="v=fix">解法</button>
          <button type="button" data-set="v=sign">訊號</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=time">
          {" "}
          <div className="ttl">AI 的知識，停在某一天</div>
          <div className="col">
            <div className="card " data-k="t1" data-if="n=1|2|3|4|5">AI 是讀了大量資料學會的</div>
            <div className="card " data-k="t2" data-if="n=2|3|4|5">
              資料只收到某一天：
              <b>知識截止日</b>
            </div>
            <div className="card " data-k="t3" data-if="n=3|4|5">之後工具一直改版，設定檔寫法變了</div>
            <div className="card " data-k="t4" data-if="n=4|5">雲端主控台改版，按鈕搬了家</div>
            <div className="card " data-k="t5" data-if="n=5">指令改名、舊參數被拿掉：照舊寫法就出錯</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fix">
          {" "}
          <div className="ttl">動手前，先給它最新資料</div>
          <div className="col">
            <div className="card " data-k="f1">官方文件的安裝頁</div>
            <div className="card " data-k="f2">更新紀錄（CHANGELOG、Release notes）</div>
            <div className="card " data-k="f3">升級指南（舊版改到新版）</div>
            <div className="card " data-k="f4">請它先讀，再說打算怎麼做</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sign">
          {" "}
          <div className="ttl">看到這些訊號就要懷疑</div>
          <div className="col">
            <div className="card bad" data-k="s1">
              <span className="mono">unknown option</span>
              ：不認得的選項
            </div>
            <div className="card bad" data-k="s2">
              <span className="mono">deprecated</span>
              ：已淘汰
            </div>
            <div className="card bad" data-k="s3">
              <span className="mono">command not found</span>
              ：找不到指令
            </div>
            <div className="card bad" data-k="s4">找不到 AI 說的那個按鈕</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">AI 的知識停在哪一天</div>
          <div className="col">
            <div className="card " data-k="e1">AI 有知識截止日</div>
            <div className="card " data-k="e2">工具、主控台一直在改</div>
            <div className="card " data-k="e3">動手前先給它最新的文件和更新紀錄</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 給的指令出現「command not found」，最好的下一步？</div>
          <div className="col">
            <div className="card " data-k="o0">叫它同一行再試一次</div>
            <div className="card " data-k="o1">請它先讀官方最新文件與更新紀錄</div>
            <div className="card " data-k="o2">重新安裝整台電腦</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=time" />
          <button data-set="n=1" />
          <button data-set="hi=t1" />
          <button data-set="n=2" />
          <button data-set="hi=t2" />
          <button data-set="n=3" />
          <button data-set="hi=t3" />
          <button data-set="n=4" />
          <button data-set="hi=t4" />
          <button data-set="n=5" />
          <button data-set="hi=t5" />
          <button data-set="v=fix" />
          <button data-set="hi=f1" />
          <button data-set="hi=f4" />
          <button data-set="v=sign" />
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
