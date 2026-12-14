// sw63-files:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "sw63-files"
export { css, js }

export default function Sw63Files() {
  return (
    <>
      {" "}
      <div className="wrap" data-s="0">
        <h1>my-site 資料夾</h1>
        <pre className="a">{"my-site/\n├── index.html\n├── about.html\n├── projects.html\n├── style.css\n├── projects.json\n├── photo.jpg\n├── cover-1.jpg\n├── cover-2.jpg\n├── bg.svg\n├── resize-photos.js\n└── README.md"}</pre>
        <pre className="b">{"my-site/\n├── index.html\n├── about.html\n├── projects.html\n├── README.md\n├── assets/\n│   ├── style.css\n│   └── images/\n│       ├── photo.jpg\n│       ├── cover-1.jpg\n│       ├── cover-2.jpg\n│       └── bg.svg\n├── content/\n│   └── projects.json\n└── tools/\n    └── resize-photos.js"}</pre>
        <div className="btns">
          <button id="mv">用 git mv 搬</button>
        </div>
      </div>
      {" "}
    </>
  )
}
