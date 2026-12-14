// sw52-late:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "已經存進去了怎麼辦"
export { css }

export default function Sw52Late() {
  return (
    <>
      {" "}
      <div className="wrap">
        <h2>.gitignore 只擋「還沒存進去」的檔案</h2>
        <div className="msg">
          <small>情況</small>
          .env 早就 commit 過了
        </div>
        <div className="bill">光是加進 .gitignore 沒有用，舊紀錄裡還看得到</div>
        <div className="why on">
          1. 把它從版控移除
          <br />
          2. 到服務後台把裡面的金鑰換掉，因為你不知道誰已經看過
        </div>
      </div>
      {" "}
    </>
  )
}
