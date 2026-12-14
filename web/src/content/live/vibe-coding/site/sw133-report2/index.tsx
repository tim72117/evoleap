// sw133-report2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "測試報告"
export { css }

export default function Sw133Report2() {
  return (
    <>
      {" "}
      <div className="top">
        <b>Playwright 測試報告</b>
        <span className="pass">12 通過</span>
        <span>· 手機、桌面　共 38 秒</span>
      </div>
      {" "}
      <div className="main">
        {" "}
        <div className="list" id="all">
          {" "}
          <div className="t">
            ✓ 首頁看得到商品
            <small>1.2s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 註冊新帳號
            <small>3.4s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 登入與登出
            <small>2.1s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 手機：加入購物車
            <small>1.9s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 桌面：加入購物車
            <small>1.8s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 結帳後看到訂單完成
            <small>2.7s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 重設密碼信寄出
            <small>2.6s</small>
          </div>
          {" "}
          <div className="t">
            ✓ 只看得到自己的訂單
            <small>2.2s</small>
          </div>
          {" "}
        </div>
        {" "}
        <div className="shot">
          <div style={{ fontSize: "22px", color: "#1e8e3e", fontWeight: "700", marginBottom: "10px" }}>全部通過</div>
          {" "}
          <div style={{ fontFamily: "ui-monospace,Menlo,monospace", background: "#1f2a2e", color: "#cfe", borderRadius: "10px", padding: "16px", fontSize: "16px", lineHeight: "1.7" }}>
            $ npm run test:e2e
            <br />
            <br />
            Running 12 tests using 4 workers
            <br />
            {"  12 passed (38.0s)"}
          </div>
          {" "}
          <p style={{ marginTop: "14px" }}>以後改完任何東西，只要一個指令，就把全站重要的路走一遍。</p>
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
