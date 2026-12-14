// launch33-portal:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "天氣資料平台｜API 金鑰"
export { css, js }

export default function Launch33Portal() {
  return (
    <>
      {" "}
      <header className="top">
        <div className="logo">
          <i />
          天氣資料平台
        </div>
        <span className="sp" />
        <span className="who">你的帳號 ▾</span>
      </header>
      {" "}
      <div className="app">
        {" "}
        <nav className="side">
          <a>總覽</a>
          <a className="on">API 金鑰</a>
          <a>用量</a>
          <a>文件</a>
          <a>方案</a>
        </nav>
        {" "}
        <main className="main">
          {" "}
          <h1>API 金鑰</h1>
          {" "}
          <p className="muted">程式呼叫 API 時要帶上金鑰，平台才知道是誰在用、用了多少。</p>
          {" "}
          <div className="card plan">
            <div>
              <b>免費方案</b>
              <span className="muted">每天 1,000 次、每分鐘 60 次</span>
            </div>
            <div className="bar">
              <i style={{ width: "3%" }} />
            </div>
            <span className="muted">今天已用 31 次</span>
          </div>
          {" "}
          <div className="card" id="list">
            {" "}
            <div className="lh">
              <h2>你的金鑰</h2>
              <button className="btn" id="new">＋ 建立金鑰</button>
            </div>
            {" "}
            <p className="muted" id="empty">還沒有金鑰。</p>
            {" "}
            <div className="form hide" id="form">
              {" "}
              <label htmlFor="kname">金鑰名稱（給自己看的）</label>
              <input id="kname" placeholder="例如 my-server" />
              {" "}
              <label htmlFor="kscope">權限</label>
              <select id="kscope">
                <option value="read">只能讀取天氣資料</option>
                <option value="all">全部權限</option>
              </select>
              {" "}
              <div style={{ marginTop: "14px" }}>
                <button className="btn" id="create">建立</button>
              </div>
              {" "}
            </div>
            {" "}
            <div className="made hide" id="made">
              {" "}
              <div className="kv">
                <span className="mono" id="kshow">bakery-server</span>
                <span className="tag ok">已啟用</span>
              </div>
              {" "}
              <div className="key mono">
                {"wx_live_••••••••••••••••3f9a "}
                <button className="btn small ghost" id="copy">複製</button>
              </div>
              {" "}
              <div className="note">
                {"這組金鑰只會完整顯示這一次。請貼到專案的 "}
                <b className="mono">.env</b>
                ，不要貼到聊天、截圖或程式碼裡。
              </div>
              {" "}
              <div className="copied hide" id="copied">已複製到剪貼簿</div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </main>
        {" "}
      </div>
      {" "}
    </>
  )
}
