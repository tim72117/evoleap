// launch31-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "shop 資料夾"
export { css }

export default function Launch31Files() {
  return (
    <>
      {" "}
      <div className="bar">~/projects/shop</div>
      <div className="wrap">
        <div className="row hi">
          <b>.env</b>
          <span>真的金鑰，只留在你的電腦（Git 忽略）</span>
        </div>
        <div className="row ">
          <b>.env.example</b>
          <span>不含值的範例，會進 Git</span>
        </div>
        <div className="row ">
          <b>.gitignore</b>
          <span>列出不進 Git 的檔案</span>
        </div>
        <div className="row ">
          <b>docs/</b>
          <span>文件</span>
        </div>
        <div className="row ">
          <b>src/</b>
          <span>程式</span>
        </div>
        <div className="row ">
          <b>package.json</b>
          <span>套件清單</span>
        </div>
      </div>
      {" "}
    </>
  )
}
