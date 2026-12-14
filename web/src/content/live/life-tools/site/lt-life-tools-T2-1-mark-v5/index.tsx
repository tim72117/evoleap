// lt-life-tools-T2-1-mark-v5:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "證件浮水印"
export { css, js }

export default function LtLifeToolsT21MarkV5() {
  return (
    <>
      {" "}
      <main className="wm-app" id="app" data-v="5" data-today="2026/11/09">
        {" "}
        <aside className="panel">
          {" "}
          <h1>證件浮水印</h1>
          {" "}
          <p className="sub">圖片只在這個瀏覽器裡處理，不會上傳</p>
          {" "}
          <button id="pick" className="btn">選擇圖片</button>
          {" "}
          <div className="fname">
            目前：
            <span id="fname">尚未選擇</span>
          </div>
          {" "}
          <label className="f">
            浮水印文字
            <input id="text" type="text" placeholder="例如：僅供租屋申請使用" />
          </label>
          {" "}
          <div className="note">後面會自動加上今天的日期</div>
          {" "}
          <label className="f">
            {"透明度 "}
            <span id="opacity-v" />
            <input id="opacity" type="range" min="10" max="80" defaultValue="30" />
          </label>
          {" "}
          <label className="f">
            {"字級 "}
            <span id="size-v" />
            <input id="size" type="range" min="16" max="60" defaultValue="22" />
          </label>
          {" "}
          <button id="download" className="btn ghost">下載新圖片</button>
          {" "}
          <div id="toast" className="toast gone" />
          {" "}
        </aside>
        {" "}
        <section className="preview">
          {" "}
          <div className="stage" id="stage">
            {" "}
            <div className="empty" id="empty">按「選擇圖片」，預覽會出現在這裡</div>
            {" "}
            <div className="broken gone" id="broken">無法顯示這個檔案</div>
            {" "}
            <div className="idcard" id="idcard">
              {" "}
              <div className="id-head">
                <span>身分證明文件</span>
                <span className="id-sample">虛構範例 SAMPLE</span>
              </div>
              {" "}
              <div className="id-body">
                {" "}
                <svg className="id-photo" viewBox="0 0 120 150">
                  <rect width="120" height="150" fill="#dfe7ef" />
                  <circle cx="60" cy="58" r="26" fill="#9fb2c6" />
                  <path d="M14 150c4-34 24-50 46-50s42 16 46 50z" fill="#9fb2c6" />
                </svg>
                {" "}
                <dl className="id-fields">
                  {" "}
                  <dt>姓名</dt>
                  <dd>林小安</dd>
                  {" "}
                  <dt>出生日期</dt>
                  <dd>1991 年 1 月 1 日</dd>
                  {" "}
                  <dt>證號</dt>
                  <dd className="mono">Z000000000</dd>
                  {" "}
                  <dt>住址</dt>
                  <dd>範例市範例區範例路 1 號</dd>
                  {" "}
                </dl>
                {" "}
              </div>
              {" "}
              <div className="id-foot">此為課程虛構範例，非真實證件</div>
              {" "}
            </div>
            {" "}
            <div className="wm" id="wm" aria-hidden="true" />
            {" "}
          </div>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
      <div className="modal gone" id="modal">
        {" "}
        <div className="sheet">
          {" "}
          <h2>選擇檔案（下載）</h2>
          {" "}
          <button className="file" data-file="id">
            {"🖼 虛構證件範例.png "}
            <small>820 KB</small>
          </button>
          {" "}
          <button className="file" data-file="txt">
            {"📄 說明.txt "}
            <small>1 KB</small>
          </button>
          {" "}
          <div className="row">
            <button className="btn ghost" id="pick-cancel">取消</button>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
