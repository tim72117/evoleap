// fs22-4k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "「請刪掉我的資料」該怎麼做？"
export { css, js }

export default function Fs224kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="mail" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=mail">來信</button>
          <button type="button" data-set="v=law">法律</button>
          <button type="button" data-set="v=days">期限</button>
          <button type="button" data-set="v=map">資料地圖</button>
          <button type="button" data-set="v=act">處理</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=mail">
          {" "}
          <div className="ttl">客服信箱的兩封信</div>
          <div className="col t">
            <div className="card s" data-k="a">
              <b>陳先生</b>
              <br />
              我想知道你們存了我哪些資料，可以給我一份嗎？
            </div>
            <div className="card s" data-k="b">
              <b>王小美</b>
              <br />
              我不會再用了，請把我的帳號和所有資料刪掉，謝謝。
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=law">
          {" "}
          <div className="ttl">當事人可以要求你……</div>
          <div className="sub">個人資料保護法 第 3 條</div>
          <div className="col t">
            <div className="card s" data-k="l1">① 查詢、閱覽</div>
            <div className="card s" data-k="l2">② 給一份複製本</div>
            <div className="card s" data-k="l3">③ 補充、更正</div>
            <div className="card s" data-k="l4">④ 停止蒐集、處理、利用</div>
            <div className="card s" data-k="l5">⑤ 刪除</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=days">
          {" "}
          <div className="ttl">而且不能拖</div>
          <div className="col t">
            <div className="card s" data-k="d1">
              查詢、閱覽、複製本：
              <b>15 天內</b>
            </div>
            <div className="card s" data-k="d2">
              更正、停止使用、刪除：
              <b>30 天內</b>
            </div>
            <div className="card s" data-k="d3">可延長一次，要書面告知原因</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=map">
          {" "}
          <div className="ttl">王小美的資料在哪裡？</div>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="card s" data-k="m1">
              {"🗄 "}
              <b>會員資料</b>
              <br />
              姓名、Email、電話
            </div>
            <div className="card s" data-k="m2">
              {"🧾 "}
              <b>訂單</b>
              <br />
              地址、買了什麼
            </div>
            <div className="card s" data-k="m3">
              {"✉ "}
              <b>電子報名單</b>
              <br />
              在寄信服務
            </div>
            <div className="card s" data-k="m4">
              {"📜 "}
              <b>錯誤追蹤、紀錄</b>
              <br />
              使用者 ID
            </div>
            <div className="card s" data-k="m5">
              {"📈 "}
              <b>流量分析</b>
              <br />
              匿名訪客 ID
            </div>
            <div className="card s" data-k="m6">
              {"💾 "}
              <b>備份</b>
              <br />
              上面全部的副本
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=act">
          {" "}
          <div className="ttl">匯出與刪除</div>
          <div className="col t">
            <div className="card s" data-k="ex">📤 匯出：各處屬於他的資料，整理成一份看得懂的檔案</div>
            <div className="card s" data-k="members">🗄 會員資料：刪除</div>
            <div className="card s" data-k="news">✉ 電子報：退訂並刪除</div>
            <div className="card s" data-k="track">📜 錯誤追蹤：依使用者 ID 刪除</div>
            <div className="card s" data-k="orders">🧾 訂單：稅法要留 → 拿掉姓名電話地址</div>
            <div className="card s" data-k="bk">💾 備份：到期自動消失；還原時記得再刪一次</div>
            <div className="card s" data-k="ga">📈 流量分析：本來就是匿名</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先有地圖，再一個一個處理</div>
          <div className="col t">
            <div className="card s" data-k="a">匯出：整理成一份</div>
            <div className="card s" data-k="b">刪除：刪、匿名、等到期</div>
            <div className="card s" data-k="c">回信說明：保留什麼、為什麼、多久</div>
            <div className="card s ok" data-k="yours">換你畫地圖：一位會員的資料會出現在哪些地方？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">王小美要求刪除</div>
          <div className="col t">
            <div className="card s" data-k="x">但她有過去的訂單，報稅要留交易紀錄</div>
            <div className="card s" data-k="y">訂單該怎麼處理？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>拿掉姓名、電話、地址，只留金額和日期，並回信說明</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=l1" />
          <button data-set="v=law" />
          <button data-set="hi=l2" />
          <button data-set="hi=l3" />
          <button data-set="hi=l5" />
          <button data-set="v=days" />
          <button data-set="hi=d1" />
          <button data-set="hi=d2" />
          <button data-set="v=map" />
          <button data-set="hi=m1" />
          <button data-set="hi=m3" />
          <button data-set="hi=m4" />
          <button data-set="hi=m6" />
          <button data-set="hi=ex" />
          <button data-set="v=act" />
          <button data-set="hi=members" />
          <button data-set="hi=news" />
          <button data-set="hi=orders" />
          <button data-set="hi=bk" />
          <button data-set="hi=ga" />
          <button data-set="hi=c" />
          <button data-set="v=end" />
          <button data-set="hi=yours" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
