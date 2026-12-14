// lt-life-tools-T1-2-list-v4-saved:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "購物清單"
export { css, js }

export default function LtLifeToolsT12ListV4Saved() {
  return (
    <>
      {" "}
      <div className="app-root">
        {" "}
        <main className="wrap" id="app" data-v="4" data-saved={"[{\"t\":\"牛奶\",\"d\":true},{\"t\":\"洗碗精\",\"d\":false},{\"t\":\"衛生紙\",\"d\":false}]"}>
          {" "}
          <h1>購物清單</h1>
          {" "}
          <p className="sub">想到就記，到了店裡一項項勾掉</p>
          {" "}
          <section className="card">
            {" "}
            <div className="add">
              <input id="item" type="text" placeholder="要買什麼？" />
              <button id="add" className="btn">新增</button>
            </div>
            {" "}
            <div className="hint" id="hint" />
            {" "}
            <ul id="list" />
            {" "}
            <div className="saved">✓ 自動存在這個瀏覽器裡</div>
            {" "}
            <div className="tools">
              <button id="export" className="btn ghost">匯出備份</button>
              <button id="import" className="btn ghost">匯入備份</button>
            </div>
            {" "}
            <div id="toast" className="toast gone" />
            {" "}
          </section>
          {" "}
        </main>
        {" "}
        <div className="modal gone" id="modal">
          {" "}
          <div className="sheet" id="picker">
            {" "}
            <h2>選擇要匯入的檔案（下載）</h2>
            {" "}
            <button className="file" data-file="backup">
              {"📄 shopping-list-backup.json "}
              <small>1 KB</small>
            </button>
            {" "}
            <button className="file" data-file="hello">
              {"📄 hello.txt "}
              <small>1 KB</small>
            </button>
            {" "}
            <button className="file" data-file="photo">
              {"🖼 photo-01.jpg "}
              <small>4.8 MB</small>
            </button>
            {" "}
            <div className="row">
              <button className="btn ghost" id="pick-cancel">取消</button>
            </div>
            {" "}
          </div>
          {" "}
          <div className="sheet gone" id="confirm">
            {" "}
            <h2>要用備份取代目前的清單嗎？</h2>
            {" "}
            <p>備份裡有 3 個項目。目前清單上的內容會被取代。</p>
            {" "}
            <div className="row">
              <button className="btn ghost" id="no">取消</button>
              <button className="btn" id="ok">取代</button>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
