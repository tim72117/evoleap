// lt-life-tools-T1-2-list-v2-saved:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "購物清單"
export { css, js }

export default function LtLifeToolsT12ListV2Saved() {
  return (
    <>
      {" "}
      <div className="app-root">
        {" "}
        <main className="wrap" id="app" data-v="2" data-saved={"[{\"t\":\"牛奶\",\"d\":true},{\"t\":\"洗碗精\",\"d\":false},{\"t\":\"衛生紙\",\"d\":false}]"}>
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
            <ul id="list" />
            {" "}
            <div className="saved">✓ 自動存在這個瀏覽器裡</div>
            {" "}
            <div id="toast" className="toast gone" />
            {" "}
          </section>
          {" "}
        </main>
        {" "}
      </div>
      {" "}
    </>
  )
}
