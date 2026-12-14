// web12-dom:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森咖啡"
export { css, js }

export default function Web12Dom() {
  return (
    <>
      {" "}
      <div className="page" data-grow="yes" data-draw="all" data-hi="none" data-goals="off">
        {" "}
        <div className="goals">
          {" "}
          <div className="goal" id="g1">把「手沖」的 div 搬進 section</div>
          {" "}
          <div className="goal" id="g2">把按鈕搬到最外層（body 底下）</div>
          {" "}
          <div className="tip">點一下節點，再點要去的地方：點容器，放到它裡面的最後面;點別的元素，放到它前面。</div>
          {" "}
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="out">
            <div className="cap">網頁畫面</div>
            <div id="render" />
          </div>
          {" "}
          <div className="treebox">
            <div className="cap">DOM 樹</div>
            <div id="tree" />
          </div>
          {" "}
        </div>
        {" "}
        <div hidden>
          <button data-set="grow=no draw=none" />
          <button data-set="grow=yes" />
          <button data-set="draw=title" />
          <button data-set="draw=picks-title" />
          <button data-set="draw=latte-text" />
          <button data-set="draw=all" />
          <button data-set="hi=none" />
          <button data-set="hi=picks" />
          <button data-set="hi=latte" />
          <button data-set="goals=on" />
          <button data-set="goals=off" />
        </div>
        {" "}
        <div hidden>
          <button data-move="pour|picks" />
          <button data-move="buy|root" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
