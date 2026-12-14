// lt-life-tools-T2-1-path:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "講義：圖片去了哪裡"
export { css, js }

export default function LtLifeToolsT21Path() {
  return (
    <>
      {" "}
      <main className="board">
        {" "}
        <h1>證件圖片，交給誰處理？</h1>
        {" "}
        <p className="lead" id="lead">點一條路，看看圖片會跑到哪裡</p>
        {" "}
        <div className="map">
          {" "}
          <div className="pc">
            {" "}
            <div className="pc-name">你的電腦</div>
            {" "}
            <div className="src">
              🖼 虛構證件範例.png
              <small>放在「下載」，不放進專案</small>
            </div>
            {" "}
            <div className="local" id="local-box">
              <b>瀏覽器裡的浮水印工具</b>
              <span>畫面在這台電腦上算出來</span>
              <span className="out">⬇ 虛構證件範例-watermark.png</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="cloud" id="cloud-box">
            <svg viewBox="0 0 160 96">
              <path d="M40 84h82a28 28 0 0 0 0-56 38 38 0 0 0-70-8A30 30 0 0 0 40 84z" fill="#fff" stroke="#9aa6b8" strokeWidth="5" />
            </svg>
            <b>AI 服務</b>
            <span>在網路的另一端</span>
          </div>
          {" "}
        </div>
        {" "}
        <div className="paths">
          {" "}
          <button className="path ai" data-p="ai">
            <b>A　把圖片拖進 AI 對話框、請 AI 打開看</b>
            <span className="res">檔案內容會送到 AI 服務</span>
          </button>
          {" "}
          <button className="path local" data-p="local">
            <b>B　在網頁上按「選擇圖片」</b>
            <span className="res">圖片只在你的瀏覽器裡，下載的是新檔</span>
          </button>
          {" "}
        </div>
        {" "}
      </main>
      {" "}
    </>
  )
}
