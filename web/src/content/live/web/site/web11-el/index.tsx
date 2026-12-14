// web11-el:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森咖啡"
export { css, js }

export default function Web11El() {
  return (
    <>
      {" "}
      <div className="page" data-boxes="off" data-tree="off" data-card="off" data-anat="none" data-part="none" data-hi="none">
        {" "}
        <div className="tools">
          {" "}
          <button type="button" data-set="boxes=on">顯示框</button>
          <button type="button" data-set="boxes=off">隱藏框</button>
          {" "}
          <button type="button" data-set="tree=on">看結構圖</button>
          {" "}
          <button type="button" data-set="card=on">包進 div</button>
          <button type="button" data-set="card=off">拿掉 div</button>
          {" "}
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="el main k-box" data-x="main" data-tag="<main>">
            {" "}
            <div className="el k-text" data-x="title" data-tag="<h1>">
              <h1>小森咖啡</h1>
            </div>
            {" "}
            <div className="el k-media" data-x="photo" data-tag="<img>">
              <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Crect width='320' height='180' rx='16' fill='%23e8d3b0'/%3E%3Ctext x='160' y='122' font-size='96' text-anchor='middle'%3E%E2%98%95%3C/text%3E%3C/svg%3E" alt="一杯手沖咖啡" />
            </div>
            {" "}
            <div className="el k-text" data-x="intro" data-tag="<p>">
              <p>衣索比亞淺焙，帶一點花香與柑橘的酸。</p>
            </div>
            {" "}
            <div className="el k-text" data-x="price" data-tag="<p>">
              <p className="price">NT$ 150</p>
            </div>
            {" "}
            <div className="el k-action" data-x="add" data-tag="<button>">
              <span className="buy">加入購物車</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="side">
            {" "}
            <div className="anat">
              {" "}
              <div className="an-title">
                <span className="part p-open">{"<h1>"}</span>
                <span className="part p-text">小森咖啡</span>
                <span className="part p-close">{"</h1>"}</span>
                <div className="lg">開頭標籤 · 內容 · 結尾標籤</div>
              </div>
              {" "}
              <div className="an-photo">
                <span className="part p-open">{"<img src=\"coffee.jpg\">"}</span>
                <div className="lg">只有一個標籤，沒有內容，也沒有結尾標籤</div>
              </div>
              {" "}
              <div className="an-main">
                <span className="part p-open">{"<main>"}</span>
                <span className="dots">……其他元素……</span>
                <span className="part p-close">{"</main>"}</span>
                <div className="lg">包住別的元素：容器</div>
              </div>
              {" "}
            </div>
            {" "}
            <div className="tree" id="tree" />
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div hidden>
          <button data-set="boxes=on" />
          <button data-set="boxes=off" />
          <button data-set="tree=on" />
          <button data-set="tree=off" />
          <button data-set="card=on" />
          <button data-set="card=off" />
          <button data-set="anat=none part=none" />
          <button data-set="anat=title part=none" />
          <button data-set="anat=title part=open" />
          <button data-set="anat=title part=text" />
          <button data-set="anat=title part=close" />
          <button data-set="anat=photo part=open" />
          <button data-set="anat=main part=none" />
          <button data-set="anat=main part=open" />
          <button data-set="anat=main part=close" />
          <button data-set="hi=none" />
          <button data-set="hi=title" />
          <button data-set="hi=photo" />
          <button data-set="hi=intro" />
          <button data-set="hi=add" />
          <button data-set="hi=card" />
          <button data-set="hi=main" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
