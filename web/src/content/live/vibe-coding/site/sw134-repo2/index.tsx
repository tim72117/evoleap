// sw134-repo2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "you/shop · 提交紀錄"
export { css }

export default function Sw134Repo2() {
  return (
    <>
      {" "}
      <div className="top">
        <b>◎ GitHub</b>
      </div>
      <div className="repo">
        <span>you /</span>
        {" "}
        <b>shop</b>
      </div>
      <div className="tabs">
        <span>程式碼</span>
        <span className="cur">提交紀錄</span>
        <span>Actions</span>
        <span>合併請求</span>
      </div>
      {" "}
      <div className="list">
        <div className="lh">main 分支</div>
        {" "}
        <div className="c" id="latest">
          <span className="ok">✓</span>
          <div>
            CI：測試環境加上 SITE_URL
            <small>你 · 剛剛</small>
          </div>
          <code>c03d7aa</code>
        </div>
        {" "}
        <div className="c">
          <span className="bad">✗</span>
          <div>
            加上 CI：每次 push 自動跑測試
            <small>你 · 10 分鐘前</small>
          </div>
          <code>a41f9c2</code>
        </div>
        {" "}
        <div className="c">
          <span className="run">·</span>
          <div>
            修正運費計算
            <small>你 · 昨天</small>
          </div>
          <code>7be0d13</code>
        </div>
        {" "}
      </div>
      {" "}
      <div className="box green" id="why">✓ test / 跑測試（1m 48s）— 單元測試 46 項、端對端測試 12 項，全部通過</div>
      {" "}
    </>
  )
}
