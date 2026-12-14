// sw52-why:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "不能進版控的四種檔案"
export { css, js }

export default function Sw52Why() {
  return (
    <>
      {" "}
      <div className="grid">
        {" "}
        <div id="env" className="card c-env">
          <div className="ic">
            <svg viewBox="0 0 48 48">
              <circle cx="16" cy="24" r="9" fill="none" stroke="currentColor" strokeWidth="4" />
              <path d="M25 24 H44 M38 24 V31 M44 24 V30" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </div>
          {" "}
          <b>.env</b>
          <span className="what">密碼、API 金鑰</span>
          {" "}
          <div className="why">
            <p>推上去等於把家裡鑰匙貼在公布欄。別人拿到金鑰，可以用你的帳號花錢。</p>
            <em>改放：.env.example（只寫欄位名稱，不寫值）</em>
          </div>
        </div>
        {" "}
        <div id="db" className="card c-db">
          <div className="ic">
            <svg viewBox="0 0 48 48">
              <ellipse cx="24" cy="11" rx="15" ry="6" fill="none" stroke="currentColor" strokeWidth="4" />
              <path d="M9 11 V37 C9 41 39 41 39 37 V11 M9 24 C9 28 39 28 39 24" fill="none" stroke="currentColor" strokeWidth="4" />
            </svg>
          </div>
          {" "}
          <b>data.db</b>
          <span className="what">資料庫檔案</span>
          {" "}
          <div className="why">
            <p>裡面是使用者的真實資料，而且一直在變。每次 commit 都多一份，越存越大，也可能外洩個資。</p>
            <em>改用：建立資料表的程式（migration）＋假資料</em>
          </div>
        </div>
        {" "}
        <div id="dist" className="card c-dist">
          <div className="ic">
            <svg viewBox="0 0 48 48">
              <rect x="8" y="14" width="32" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="4" />
              <path d="M8 22 H40 M18 8 L24 14 L30 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
          {" "}
          <b>dist/</b>
          <span className="what">build 產物</span>
          {" "}
          <div className="why">
            <p>是從原始碼「產生」出來的。存進去只會和原始碼打架：改了原始碼卻忘了重新 build，兩份就對不上。</p>
            <em>需要時：npm run build 重新產生</em>
          </div>
        </div>
        {" "}
        <div id="nm" className="card c-nm">
          <div className="ic">
            <svg viewBox="0 0 48 48">
              <rect x="6" y="6" width="14" height="14" rx="2" fill="currentColor" />
              <rect x="28" y="6" width="14" height="14" rx="2" fill="currentColor" opacity=".6" />
              <rect x="6" y="28" width="14" height="14" rx="2" fill="currentColor" opacity=".6" />
              <rect x="28" y="28" width="14" height="14" rx="2" fill="currentColor" opacity=".35" />
            </svg>
          </div>
          {" "}
          <b>node_modules/</b>
          <span className="what">下載來的套件</span>
          {" "}
          <div className="why">
            <p>動不動就上萬個檔案、幾百 MB，而且都是別人的程式。package.json 已經記下要哪些套件。</p>
            <em>需要時：npm install 全部裝回來</em>
          </div>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
