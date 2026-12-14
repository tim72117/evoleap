// fs30-2a-order:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙 線上訂購"
export { css, js }

export default function Fs302aOrder() {
  return (
    <>
      {" "}
      <div className="page" data-v="form" data-hi="none" data-slot="none" data-msg="none">
        {" "}
        <nav>
          <button type="button" data-set="v=form">訂購</button>
          <button type="button" data-set="v=plan">方案紀錄</button>
        </nav>
        {" "}
        <section data-if="v=form">
          {" "}
          <div className="ttl">訂購表單</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">品項：伯爵茶蛋糕　取貨日：11/14（六）</div>
            {" "}
            <div className="card" data-k="slot">
              {"取貨時段\n    "}
              <div className="chips" style={{ margin: "6px 0 0" }}>
                <button className="chip" data-set="slot=am">上午 9–12</button>
                <button className="chip" data-set="slot=pm">下午 13–18</button>
              </div>
              {" "}
              <div data-if="slot=pm" className="muted">已選：下午</div>
            </div>
            {" "}
            <div className="chips">
              <button className="chip" data-k="send" id="send-none" data-if="slot=none" data-set="msg=need">送出訂單</button>
              <button className="chip" data-k="send" data-if="slot=am|pm" data-set="msg=ok">送出訂單</button>
            </div>
            {" "}
            <div className="card" data-k="err" data-if="msg=need">
              <span className="tag r">!</span>
              {" 請選擇取貨時段"}
            </div>
            {" "}
            <div className="card" data-k="ok" data-if="msg=ok">
              {"✓ 訂單已送出：11/14 "}
              <b>下午</b>
              取貨
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=plan">
          {" "}
          <div className="ttl">方案的兩輪修改</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="v1">
              <span className="tag r">第 1 版</span>
              {" 新資料表、後台頁、每 30 分鐘一格、名額檢查"}
            </div>
            {" "}
            <div className="card" data-k="v2">
              <span className="tag g">第 2 版</span>
              {" 上午／下午、存在 orders、只改 4 個檔"}
            </div>
            {" "}
            <div className="card" data-k="add">補上：舊訂單顯示「未指定」</div>
            {" "}
            <div className="card" data-k="run">執行：一次到位，回頭 0 次</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=form" />
          <button data-set="msg=need" />
          <button data-set="hi=err" />
          <button data-set="msg=none" />
          <button data-set="slot=pm" />
          <button data-set="msg=ok" />
          <button data-set="hi=ok" />
          <button data-set="v=plan" />
          <button data-set="hi=run" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
