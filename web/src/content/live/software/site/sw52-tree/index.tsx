// sw52-tree:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "shop 資料夾"
export { css, js }

export default function Sw52Tree() {
  return (
    <>
      {" "}
      <div className="wrap">
        <div className="path">shop/</div>
        <div className="f" id="src">
          📁 src/
          <span>你寫的程式，該存</span>
        </div>
        <div className="f" id="dist">
          📁 dist/
          <span>build 出來的成品</span>
        </div>
        <div className="f" id="nm">
          📁 node_modules/
          <span>下載來的套件</span>
        </div>
        <div className="f" id="env">
          📄 .env
          <span>密碼和金鑰</span>
        </div>
        <div className="f" id="db">
          📄 data.db
          <span>資料庫檔案</span>
        </div>
        <div className="f" id="pkg">
          📄 package.json
          <span>用了哪些套件，該存</span>
        </div>
        <div className="f" id="readme">
          📄 README.md
          <span>說明文件，該存</span>
        </div>
      </div>
      {" "}
    </>
  )
}
