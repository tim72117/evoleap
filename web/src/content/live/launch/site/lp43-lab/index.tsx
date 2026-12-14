// lp43-lab:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "金流後台｜Webhook 測試"
export { css, js }

export default function Lp43Lab() {
  return (
    <>
      {" "}
      <div className="top">
        金流後台 · Webhook 測試
        <span className="tmode">測試模式</span>
      </div>
      <div className="lay">
        <div className="box evbox">
          <h2>送一個模擬事件</h2>
          <div className="evs">
            <button className="ev" id="e-created">
              訂閱成立
              <small>subscription.created</small>
            </button>
            <button className="ev" id="e-failed">
              續訂扣款失敗
              <small>invoice.payment_failed</small>
            </button>
            <button className="ev" id="e-canceled">
              取消訂閱
              <small>subscription.canceled</small>
            </button>
            <button className="ev" id="e-dup">
              再送一次（重送）
              <small>同一個 subscription.canceled</small>
            </button>
            <button className="ev bad" id="e-forged">
              假冒的事件
              <small>簽章對不上</small>
            </button>
          </div>
        </div>
        <div className="box dbbox">
          <h2>你的本機資料庫</h2>
          <h3>訂閱 subscriptions</h3>
          <table>
            <tbody>
              <tr>
                <th>編號</th>
                <th>會員</th>
                <th>status</th>
              </tr>
              <tr id="sub">
                <td colSpan={3} className="empty">還沒有資料</td>
              </tr>
            </tbody>
          </table>
          <h3>會員 members</h3>
          <table>
            <tbody>
              <tr>
                <th>id</th>
                <th>名字</th>
                <th>role</th>
              </tr>
              <tr>
                <td>7</td>
                <td>小安</td>
                <td id="role">一般</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="box logbox" id="logbox">
          <h2>送出紀錄</h2>
          <table id="log">
            <tbody>
              <tr>
                <th>事件</th>
                <th>你的伺服器回應</th>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="tail" />
      {" "}
    </>
  )
}
