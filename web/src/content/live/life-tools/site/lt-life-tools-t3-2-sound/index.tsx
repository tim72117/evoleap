// lt-life-tools-t3-2-sound:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "音效從哪裡來"
export { css, js }

export default function LtLifeToolsT32Sound() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="ttl">音效從哪裡來？</div>
        {" "}
        <div className="tabs">
          <button className="tab" data-go="1">用音檔</button>
          <button className="tab" data-go="2">瀏覽器自己產生</button>
        </div>
        {" "}
        <div className="cols">
          {" "}
          <div className="c bad r1">
            {" "}
            <div className="h">🎵 下載音檔</div>
            {" "}
            <div className="files">
              <span>index.html</span>
              <span>styles.css</span>
              <span>script.js</span>
              <span className="x">tick.mp3</span>
              <span className="x">ding.mp3</span>
            </div>
            {" "}
            <ul>
              <li>專案多出檔案</li>
              <li>可能連到外部網址</li>
              <li>來源、授權要另外查</li>
            </ul>
            {" "}
          </div>
          {" "}
          <div className="c good r2">
            {" "}
            <div className="h">🔊 瀏覽器內建產生</div>
            {" "}
            <div className="files">
              <span>index.html</span>
              <span>styles.css</span>
              <span>script.js</span>
            </div>
            {" "}
            <svg viewBox="0 0 520 120" className="wave" aria-hidden="true">
              {" "}
              <g stroke="#2f6fde" strokeWidth="4" fill="none" strokeLinecap="round">
                {" "}
                <path d="M10 60 l6 -22 l6 44 l6 -22" />
                <path d="M70 60 l6 -22 l6 44 l6 -22" />
                <path d="M130 60 l6 -22 l6 44 l6 -22" />
                <path d="M190 60 l6 -22 l6 44 l6 -22" />
                {" "}
              </g>
              {" "}
              <path d="M290 60 q10 -50 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#e0622e" strokeWidth="5" fill="none" />
              {" "}
              <text x="90" y="112" fontSize="18" fill="#5b6470" textAnchor="middle">滴答 滴答（短）</text>
              {" "}
              <text x="390" y="112" fontSize="18" fill="#5b6470" textAnchor="middle">叮～（長一點、高一點）</text>
              {" "}
            </svg>
            {" "}
            <ul>
              <li>程式現場「做」出聲音</li>
              <li>專案還是只有三個檔案</li>
              <li>多數瀏覽器要先點過頁面才會出聲</li>
            </ul>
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
