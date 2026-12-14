// fs4-2k-wire:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "草圖與流程"
export { css, js }

export default function Fs42kWire() {
  return (
    <>
      {" "}
      <div className="page" data-v="done" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=done">完成稿</button>
          <button type="button" data-set="v=wire">線框圖</button>
          <button type="button" data-set="v=flow">使用流程</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=done">
          {" "}
          <div className="mock pretty">
            <b>🥐 小森烘焙</b>
            <div className="hero">今日現烤 · 早上 8 點出爐</div>
            <div className="r">🥐可頌　NT$ 55</div>
            <div className="r">🍞吐司　NT$ 80</div>
            <div className="btn">開始預訂</div>
          </div>
          {" "}
          <div className="card" data-k="note" data-if="n=1">
            做到這裡才發現流程不對：客人想
            <b>先選取貨時間</b>
            ，再選麵包。前面的功夫就白費了。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=wire">
          {" "}
          <div className="mock wf" data-k="wf">
            <div className="box">標題</div>
            <div className="box big2">╳ 大圖</div>
            <div className="box">品項　價格　［＋］</div>
            <div className="box">品項　價格　［＋］</div>
            <div className="box">［ 開始預訂 ］</div>
          </div>
          {" "}
          <div className="card" data-k="rule">
            <b>只用灰框框排位置</b>
            <br />
            ✓ 放什麼、放哪裡　✗ 不管顏色、照片、字型
            <br />
            五分鐘就能重畫一張
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="flow" data-k="flow">
            <div className="card">🏠 首頁</div>
            <div>↓</div>
            <div className="card">📋 選麵包</div>
            <div>↓</div>
            <div className="card">🕐 選取貨時間</div>
            <div>↓</div>
            <div className="card">✅ 完成（訂單編號）</div>
          </div>
          {" "}
          <div className="card" data-k="stuck">
            每個箭頭都是一顆要按的按鈕。
            <b>走不回去、走不下去</b>
            的地方，就是要修的地方。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先對流程，再對顏色</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">草圖改一次五分鐘；完成稿改一次五小時</div>
            {" "}
            <div className="card">線框圖排位置，使用流程走一遍</div>
            {" "}
            <div className="card" data-k="exit">
              完成頁要有路可走：
              <b>回首頁</b>
              或
              <b>再訂一筆</b>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=done" />
          <button data-set="n=1" />
          <button data-set="hi=note" />
          <button data-set="v=wire" />
          <button data-set="hi=wf" />
          <button data-set="hi=rule" />
          <button data-set="v=flow" />
          <button data-set="hi=flow" />
          <button data-set="hi=stuck" />
          <button data-set="v=end" />
          <button data-set="hi=none" />
          <button data-set="hi=exit" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
