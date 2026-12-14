// sw133-report1:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "測試報告"
export { css, js }

export default function Sw133Report1() {
  return (
    <>
      {" "}
      <div className="top">
        <b>Playwright 測試報告</b>
        <span className="pass">10 通過</span>
        <span className="fail">2 失敗</span>
        <span>· 手機（iPhone 尺寸）</span>
      </div>
      {" "}
      <div className="main">
        {" "}
        <div className="list">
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
          <button className="t" id="t4">
            ✗ 手機：加入購物車
            <small>30.0s</small>
          </button>
          {" "}
          <div className="t">
            ✓ 桌面：加入購物車
            <small>1.8s</small>
          </div>
          {" "}
          <button className="t" id="t6">
            ✗ 結帳後看到訂單完成
            <small>5.0s</small>
          </button>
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
        <div className="shot" id="shot">
          {" "}
          <div className="empty">點一個失敗的測試，看截圖與錯誤</div>
          {" "}
          <div className="hint" id="h4">
            {"失敗的那一刻（自動截圖）\n      "}
            <div className="err">{"TimeoutError: 點不到「加入購物車」\n元素被另一個元素蓋住：<div class=\"cookie-banner\">"}</div>
            {" "}
            <div className="phone">
              <div className="ph">小森選物　🛒 0</div>
              <div className="im" />
              <div className="nm">手工皂 NT$ 280</div>
              <div className="bt">加入購物車</div>
              {" "}
              <div className="ck">
                我們使用 Cookie 改善你的瀏覽體驗。
                <br />
                <span>知道了</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="hint" id="h6">
            {"失敗的那一刻（自動截圖）\n      "}
            <div className="err">{"expect(getByText('訂單完成')).toBeVisible()\n等了 5000ms，畫面上還是「處理中…」"}</div>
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
