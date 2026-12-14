// launch35-policy:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "隱私權政策 · 小森烘焙"
export { css }

export default function Launch35Policy() {
  return (
    <>
      {" "}
      <div className="draft" id="draft">草稿：發布前請逐條確認，標黃的地方需要你決定</div>
      {" "}
      <div className="doc">
        {" "}
        <h1>隱私權政策</h1>
        <p className="up">最後更新：2026-11-09</p>
        {" "}
        <section id="p-collect">
          <h2>一、我們收集哪些資料</h2>
          <table>
            <tbody>
              <tr>
                <th>資料</th>
                <th>在哪裡收集</th>
                <th>用途</th>
                <th>保存期限</th>
              </tr>
              <tr>
                <td>姓名、Email、電話</td>
                <td>註冊、結帳</td>
                <td>訂單通知、取貨聯絡</td>
                <td>刪除帳號為止</td>
              </tr>
              <tr>
                <td>宅配地址</td>
                <td>結帳（選宅配時）</td>
                <td>寄送商品</td>
                <td>訂單匿名化前</td>
              </tr>
              <tr>
                <td>聯絡表單留言</td>
                <td>聯絡我們</td>
                <td>回覆問題</td>
                <td>
                  <mark>一年（請確認）</mark>
                </td>
              </tr>
              <tr>
                <td>匿名造訪紀錄</td>
                <td>GA4（同意後）</td>
                <td>改善網站</td>
                <td>14 個月</td>
              </tr>
              <tr>
                <td>錯誤回報</td>
                <td>錯誤追蹤服務</td>
                <td>修正錯誤</td>
                <td>90 天</td>
              </tr>
            </tbody>
          </table>
        </section>
        {" "}
        <section id="p-share">
          <h2>二、會交給誰</h2>
          <p>只交給提供服務的廠商：金流（付款）、寄信服務、GA4、錯誤追蹤服務。不會出售或提供給他人做廣告。</p>
        </section>
        {" "}
        <section id="p-rights">
          <h2>三、你的權利</h2>
          <p>
            {"你可以要求查詢、取得複製本、更正、停止使用或刪除你的資料。請寫信到 "}
            <mark>privacy@shop.example（請確認信箱）</mark>
            ，我們會在 15 天內（刪除為 30 天內）處理。
          </p>
        </section>
        {" "}
      </div>
    </>
  )
}
