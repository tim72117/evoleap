// fs32-1k-tree:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩個 AI 怎麼不打架"
export { css, js }

export default function Fs321kTree() {
  return (
    <>
      {" "}
      <div className="page" data-v="kitchen" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=kitchen">廚房</button>
          <button type="button" data-set="v=tree">工作桌</button>
          <button type="button" data-set="v=rules">哪些能平行</button>
        </nav>
        {" "}
        <section data-if="v=kitchen">
          {" "}
          <div className="ttl">兩個廚師，一張砧板</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3">師傅甲：我來切水果做塔。</div>
          {" "}
          <div className="msg" data-k="one" data-if="n=2|3">師傅乙：我要在同一張砧板上揉麵團……</div>
          {" "}
          <div className="msg me" data-k="two" data-if="n=3">師傅甲：那就各用一張砧板，做完再一起裝盤！</div>
          {" "}
          <div className="card" data-k="map">廚師＝工作階段　砧板＝worktree　裝盤＝合併</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tree">
          {" "}
          <div className="ttl">一個專案，兩張工作桌</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="main">
              {"📁 專案 bakery "}
              <span className="mono">main</span>
            </div>
            {" "}
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }} data-k="desks" data-if="n=1|2">
              {" "}
              <div className="card">
                <b>工作桌 A</b>
                <div className="mono">feat-menu</div>
                <div>AI 一號：改菜單頁</div>
              </div>
              {" "}
              <div className="card">
                <b>工作桌 B</b>
                <div className="mono">fix-footer</div>
                <div>AI 二號：修頁尾</div>
              </div>
              {" "}
            </div>
            {" "}
            <div className="card" data-k="merge" data-if="n=2">做完各自合併回 main：改的是不同檔案，不衝突</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rules">
          {" "}
          <div className="ttl">這兩件事能一起做嗎？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="ok">
              <span className="tag g">可以平行</span>
              {" 改不同頁面、寫文件、查資料、跑測試"}
            </div>
            {" "}
            <div className="card" data-k="bad">
              <span className="tag r">會打架</span>
              {" 改同一個檔、同時改資料庫結構、同時部署"}
            </div>
            {" "}
            <div className="card" data-k="ask">先問：這兩件事，會不會改到同一個地方？</div>
            {" "}
            <div className="card" data-k="two">剛開始，一次開兩個就好：結果都還要你看</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=one" />
          <button data-set="n=3" />
          <button data-set="hi=two" />
          <button data-set="hi=map" />
          <button data-set="n=0" />
          <button data-set="v=tree" />
          <button data-set="hi=main" />
          <button data-set="hi=desks" />
          <button data-set="hi=merge" />
          <button data-set="v=rules" />
          <button data-set="hi=ok" />
          <button data-set="hi=bad" />
          <button data-set="hi=ask" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
