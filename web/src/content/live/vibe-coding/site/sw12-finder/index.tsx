// sw12-finder:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "家目錄"
export { css, js }

export default function Sw12Finder() {
  return (
    <>
      {" "}
      <div className="page" id="page">
        {" "}
        <div className="fin" id="fin">
          {" "}
          <div className="fin-bar">
            <i className="r" />
            <i className="y" />
            <i className="g" />
            <span className="fin-title">家目錄</span>
          </div>
          {" "}
          <div className="fin-body">
            {" "}
            <ul className="fin-side">
              {" "}
              <li>最近項目</li>
              <li>應用程式</li>
              <li>桌面</li>
              <li>文件</li>
              <li>下載</li>
              {" "}
              <li className="cur">你的家目錄</li>
              {" "}
            </ul>
            {" "}
            <div className="fin-grid dl">
              <div className="fi file">
                <span className="ic" />
                報稅資料.pdf
              </div>
              <div className="fi file">
                <span className="ic" />
                旅行照片.zip
              </div>
              <div className="fi file">
                <span className="ic" />
                合約掃描.pdf
              </div>
              <div className="fi file">
                <span className="ic" />
                會議記錄.docx
              </div>
              <div className="fi file">
                <span className="ic" />
                舊的安裝檔
              </div>
              <div className="fi file">
                <span className="ic" />
                孩子的作業.jpg
              </div>
            </div>
            {" "}
            <div className="fin-grid home">
              {" "}
              <div className="fi">
                <span className="ic" />
                Desktop
              </div>
              {" "}
              <div className="fi">
                <span className="ic" />
                Documents
              </div>
              {" "}
              <div className="fi">
                <span className="ic" />
                Downloads
              </div>
              {" "}
              <div className="fi proj">
                <span className="ic" />
                projects
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div hidden>
          <button id="fin-mk" />
          <button id="fin-dl" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
