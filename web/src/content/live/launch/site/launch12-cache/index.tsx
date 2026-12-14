// launch12-cache:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "快取小實驗"
export { css, js }

export default function Launch12Cache() {
  return (
    <>
      {" "}
      <main className="lab">
        {" "}
        <h1>快取小實驗</h1>
        {" "}
        <p className="lead">手機裡有一份網頁的副本。主機更新之後，會看到哪一版？自己按按看。</p>
        {" "}
        <section className="stage">
          {" "}
          <div className="box phone">
            {" "}
            <h2>阿哲的手機（瀏覽器）</h2>
            {" "}
            <div className="copy" id="copy">
              {" "}
              <span className="big">
                {"副本：第 "}
                <b id="copyV">1</b>
                {" 版"}
              </span>
              {" "}
              <div className="meter">
                <i id="meterFill" />
              </div>
              {" "}
              <p className="age" id="age" />
              {" "}
              <p className="state" id="state" />
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="mid" aria-hidden="true">⇄</div>
          {" "}
          <div className="box host">
            {" "}
            <h2>網站主機（xiaosen-bakery.example）</h2>
            {" "}
            <div className="copy">
              {" "}
              <span className="big">
                {"現在是第 "}
                <b id="hostV">1</b>
                {" 版"}
              </span>
              {" "}
              <p className="hdr">
                <code>
                  Cache-Control: max-age=
                  <span id="hdrAge">600</span>
                </code>
              </p>
              {" "}
              <p className="age">回應網頁時，附上的保存期限</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section className="result" id="result" aria-live="polite">按下面的按鈕，看畫面是從哪裡來的。</section>
        {" "}
        <section className="controls">
          {" "}
          <button type="button" id="publish" className="b host-b">① 主機發布新版</button>
          {" "}
          <button type="button" id="open" className="b">② 普通重新整理</button>
          {" "}
          <button type="button" id="hard" className="b">強制重新整理</button>
          {" "}
          <button type="button" id="wait5" className="b">時間過 5 分鐘</button>
          {" "}
        </section>
        {" "}
        <section className="opts">
          {" "}
          <label>
            {"主機給的保存期限\n        "}
            <select id="maxage">
              {" "}
              <option value="600">max-age=600（10 分鐘）</option>
              {" "}
              <option value="60">max-age=60（1 分鐘）</option>
              {" "}
              <option value="0">max-age=0（每次都問主機）</option>
              {" "}
            </select>
            {" "}
          </label>
          {" "}
          <button type="button" id="reset" className="b ghost">重來</button>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
