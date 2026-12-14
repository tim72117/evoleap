// lt-life-tools-T2-2-resize-v2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "照片批次縮小"
export { css, js }

export default function LtLifeToolsT22ResizeV2() {
  return (
    <>
      {" "}
      <main className="rs" id="app" data-v="2">
        {" "}
        <aside className="panel">
          {" "}
          <h1>照片批次縮小</h1>
          {" "}
          <p className="sub">照片只在這個瀏覽器裡處理，不會上傳</p>
          {" "}
          <button id="pick" className="btn">選擇照片（可多選）</button>
          {" "}
          <div id="picked" className="picked" />
          {" "}
          <label className="f">
            最長邊（px）
            <input id="edge" type="number" defaultValue="1600" />
          </label>
          {" "}
          <label className="f">
            品質
            <select id="quality" defaultValue="mid">
              <option value="high">高</option>
              <option value="mid">中</option>
              <option value="low">低</option>
            </select>
          </label>
          {" "}
          <button id="go" className="btn">縮小並下載</button>
          {" "}
        </aside>
        {" "}
        <section className="results">
          <h2>結果</h2>
          <div id="out" />
        </section>
        {" "}
      </main>
      {" "}
      <div className="modal gone" id="modal">
        {" "}
        <div className="sheet">
          {" "}
          <h2>選擇照片（下載 / 範例照片）</h2>
          {" "}
          <button className="file" data-set="photos">
            {"🖼 photo-01.jpg … photo-10.jpg "}
            <small>10 張</small>
          </button>
          {" "}
          <button className="file" data-set="mixed">
            {"🗂 photo-01、photo-04、photo-big.jpg、notes.txt、IMG_0042.HEIC "}
            <small>5 個</small>
          </button>
          {" "}
          <div className="row">
            <button className="btn ghost" id="pick-cancel">取消</button>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
