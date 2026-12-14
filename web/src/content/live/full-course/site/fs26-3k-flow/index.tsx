// fs26-3k-flow:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "程式怎麼發文"
export { css, js }

export default function Fs263kFlow() {
  return (
    <>
      {" "}
      <div className="page" data-v="accident" data-hi="none" data-n="0" data-a="0" data-r="0">
        {" "}
        <nav>
          <button type="button" data-set="v=accident">事故</button>
          <button type="button" data-set="v=flow">發文流程</button>
          <button type="button" data-set="v=key">權杖與審核</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=accident">
          {" "}
          <div className="ttl">早上七點，訊息湧進來</div>
          <div className="msg" data-k="m1">粉絲 A：貼文說可頌一個 6 元是真的嗎？我要 20 個！</div>
          <div className="msg" data-k="m2">粉絲 B：6 元？？我也要訂 30 個</div>
          <div className="card bad" data-k="boss" data-if="a=1">
            <b>老闆</b>
            ：自動發文程式把 65 寫成 6，半夜就發出去了……
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">程式怎麼替你發文</div>
          <div className="sub">
            <b>API</b>
            ：平台開給程式用的窗口
          </div>
          <div className="grid">
            <div className="card " data-k="f1" data-if="n=1|2|3|4|5|6|7|8|9">
              <b>1 新消息</b>
              <div className="muted">CHANGELOG、新課</div>
            </div>
            <div className="card " data-k="f2" data-if="n=2|3|4|5|6|7|8|9">
              <b>2 AI 起草</b>
              <div className="muted">寫成貼文草稿</div>
            </div>
            <div className="card " data-k="f3" data-if="n=3|4|5|6|7|8|9">
              <b>3 人核准</b>
              <div className="muted">看過才放行</div>
            </div>
            <div className="card " data-k="f4" data-if="n=4|5|6|7|8|9">
              <b>4 程式發布</b>
              <div className="muted">帶著權杖呼叫 API</div>
            </div>
            <div className="card " data-k="f5" data-if="n=4|5|6|7|8|9">
              <b>5 粉絲專頁</b>
              <div className="muted">貼文出現</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=key">
          {" "}
          <div className="ttl">權杖（token）：程式的通行證</div>
          <div className="col">
            <div className="card " data-k="k1">
              誰、能做什麼、到什麼時候
              <div className="muted">能發文到「小森烘焙」· 60 天後過期 · 不能讀私訊</div>
            </div>
            <div className="card " data-k="k2">像大樓磁卡：只開該開的門、會過期、不能外流</div>
            <div className="card bad" data-k="k3">
              <b>不要</b>
              貼到對話裡，也不要放進公開的程式碼
            </div>
            <div className="card " data-k="k4" data-if="r=1">
              <b>平台審核</b>
              ：用途、隱私權政策，有時還要示範影片
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">發文前一定有人核准</div>
          <div className="col">
            <div className="card " data-k="e1">API：給程式用的窗口</div>
            <div className="card " data-k="e2">權杖：程式的通行證，不能外流</div>
            <div className="card " data-k="e3">審核：申請發文權限要先過關</div>
            <div className="card " data-k="e4">發文前一定有人核准</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 起草的貼文，哪一件事一定要人來做？</div>
          <div className="col">
            <div className="card " data-k="o0">把草稿排版成段落</div>
            <div className="card " data-k="o1">發出去之前的核准</div>
            <div className="card " data-k="o2">呼叫 API 把貼文送出</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=m1" />
          <button data-set="hi=m2" />
          <button data-set="a=1" />
          <button data-set="hi=boss" />
          <button data-set="v=flow" />
          <button data-set="n=1" />
          <button data-set="hi=f1" />
          <button data-set="n=2" />
          <button data-set="hi=f2" />
          <button data-set="n=3" />
          <button data-set="hi=f3" />
          <button data-set="n=4" />
          <button data-set="hi=f4" />
          <button data-set="v=key" />
          <button data-set="hi=k1" />
          <button data-set="hi=k2" />
          <button data-set="r=1" />
          <button data-set="hi=k4" />
          <button data-set="v=end" />
          <button data-set="hi=e4" />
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
