// fs25-4k-console:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "搜尋主控台"
export { css, js }

export default function Fs254kConsole() {
  return (
    <>
      {" "}
      <div className="page" data-v="verify" data-hi="none" data-o="0">
        {" "}
        <nav>
          <button type="button" data-set="v=verify">擁有權驗證</button>
          <button type="button" data-set="v=index">網頁收錄</button>
          <button type="button" data-set="v=perf">搜尋成效</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=verify">
          {" "}
          <div className="card" data-k="analogy">像在門口貼紙條：能把暗號貼上去的人，就是有鑰匙的屋主</div>
          {" "}
          <div className="card mt">
            {"在網域的 DNS 加一筆 "}
            <b>TXT</b>
            {" 紀錄"}
          </div>
          {" "}
          <div className="code mt" data-k="txt">site-verification=k7Qm2xR9aLw4</div>
          {" "}
          <div className="chips mt">
            <button className="btn" id="verify" data-set="o=1">驗證</button>
          </div>
          {" "}
          <div className="card" data-k="vok" data-if="o=1">
            <span className="tag g">✓ 已驗證</span>
            {" 報表大約一兩天後出現"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=index">
          {" "}
          <div className="g2">
            <div className="card">
              <span className="big">18</span>
              <br />
              已收錄
            </div>
            <div className="card">
              <span className="big">4</span>
              <br />
              未收錄
            </div>
          </div>
          {" "}
          <div className="card mt" data-k="why">
            未收錄的原因
            <div className="row mt">
              <span>已偵測到，尚未收錄</span>
              <span>2</span>
            </div>
            <div className="row">
              <span>有 noindex（例如 /cart）</span>
              <span>1</span>
            </div>
            <div className="row">
              <span>找不到網頁（404）</span>
              <span>1</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=perf">
          {" "}
          <div className="sub">過去 28 天</div>
          {" "}
          <div className="col">
            <div className="card" data-k="imp">
              <b>3,420</b>
              {" 曝光"}
              <br />
              <span className="muted">出現在搜尋結果的次數</span>
            </div>
            {" "}
            <div className="card" data-k="clk">
              <b>186</b>
              {" 點擊"}
              <br />
              <span className="muted">真的點進來</span>
            </div>
            {" "}
            <div className="card" data-k="ctr">
              <b>5.4%</b>
              {" 點閱率"}
              <br />
              <span className="muted">點擊 ÷ 曝光</span>
            </div>
            {" "}
            <div className="card" data-k="pos">
              <b>8.7</b>
              {" 平均排名"}
              <br />
              <span className="muted">數字越小越前面</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="col">
            <div className="card">驗證：在 DNS 加 TXT 紀錄</div>
            <div className="card">收錄：哪些頁面被收進去、為什麼沒收</div>
            {" "}
            <div className="card" data-k="perf">成效：曝光、點擊、點閱率、排名</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=analogy" />
          <button data-set="hi=txt" />
          <button data-set="hi=vok" />
          <button data-set="v=index" />
          <button data-set="hi=why" />
          <button data-set="v=perf" />
          <button data-set="hi=imp" />
          <button data-set="hi=clk" />
          <button data-set="hi=ctr" />
          <button data-set="hi=pos" />
          <button data-set="v=end" />
          <button data-set="hi=perf" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
