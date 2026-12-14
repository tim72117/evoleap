// launch31-mail:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "寄信服務｜API Keys"
export { css, js }

export default function Launch31Mail() {
  return (
    <>
      {" "}
      <div className="top">寄信服務後台</div>
      <div className="wrap">
        <h2>API Keys</h2>
        <div className="card">
          <div>
            <b>舊金鑰</b>
            <span className="tag" id="oldTag">使用中</span>
          </div>
          <div className="mono">mail_live_••••••••7c21</div>
          <button className="danger" id="revoke">撤銷</button>
        </div>
        <button id="new">＋ 建立新金鑰（只開寄信權限）</button>
        <div className="card hide" id="made">
          <div>
            <b>shop-mail-2</b>
            <span className="tag">使用中</span>
          </div>
          <div className="mono">mail_live_••••••••e94b</div>
          <button id="copy">複製</button>
          <div className="note">自己貼到雲端的機密設定和本機的 .env，不貼進對話</div>
          <div className="hide" id="copied">已複製到剪貼簿</div>
        </div>
      </div>
      {" "}
    </>
  )
}
