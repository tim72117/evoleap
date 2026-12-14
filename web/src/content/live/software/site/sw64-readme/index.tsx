// sw64-readme:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "README 對照"
export { css, js }

export default function Sw64Readme() {
  return (
    <>
      {" "}
      <div className="wrap" data-s="0">
        {" "}
        <div className="head">
          {" "}
          <h1>README 說的，和實際的一樣嗎？</h1>
          {" "}
          <div className="btns">
            <button id="compare">對照</button>
            <button id="update">換成新版 README</button>
          </div>
          {" "}
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="col">
            {" "}
            <div className="ct">README.md ·「目錄結構」段落</div>
            {" "}
            <pre className="md old">
              <span className="h">## 目錄結構</span>
              {"\nmy-site/\n├── index.html      首頁\n├── about.html      關於我\n├── projects.html   作品\n"}
              <span className="x" id="m1">├── style.css       全站樣式</span>
              {"\n"}
              <span className="x" id="m2">├── projects.json   作品資料</span>
              {"\n"}
              <span className="x" id="m3">├── photo.jpg、cover-*.jpg、bg.svg</span>
              {"\n"}
              <span className="x" id="m4">└── resize-photos.js  縮圖工具</span>
            </pre>
            {" "}
            <pre className="md new">
              <span className="h">## 目錄結構</span>
              {"\nmy-site/\n├── index.html、about.html、projects.html\n│                   頁面（放最上層，GitHub Pages 才找得到）\n"}
              <span className="y">{"├── assets/         網頁會用到的資源\n│   ├── style.css   全站樣式\n│   └── images/     照片、封面、背景圖\n├── content/        內容資料\n│   └── projects.json  作品清單（改作品只改這裡）\n└── tools/          自己用的小工具，網站不會載入\n    └── resize-photos.js"}</span>
            </pre>
            {" "}
          </div>
          {" "}
          <div className="col">
            {" "}
            <div className="ct">實際的資料夾</div>
            {" "}
            <pre className="md real">
              {"my-site/\n├── index.html\n├── about.html\n├── projects.html\n├── README.md\n"}
              <span className="z">{"├── assets/\n│   ├── style.css\n│   └── images/\n│       ├── photo.jpg、cover-1.jpg\n│       └── cover-2.jpg、bg.svg\n├── content/\n│   └── projects.json\n└── tools/\n    └── resize-photos.js"}</span>
            </pre>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="verdict v1">4 處對不上：README 還是搬家前的樣子</div>
        {" "}
        <div className="verdict v2">✓ README 和實際的資料夾一致</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
