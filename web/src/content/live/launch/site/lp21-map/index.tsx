// lp21-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "前端、後端與 API"
export { css }

export default function Lp21Map() {
  return (
    <>
      {" "}
      <section id="s2">
        <h2>客人看得到的：前端</h2>
        <div className="flow">
          <div className="node key">
            <b>瀏覽器</b>
            <span>前端：客人看到的畫面</span>
          </div>
          <div className="arrow">
            打開網址，拿到畫面
            <i>→</i>
          </div>
          <div className="node ">
            <b>GitHub Pages</b>
            <span>放網頁檔案的地方</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s3">
        <h2>按下送出，沒有人接</h2>
        <div className="flow">
          <div className="node ">
            <b>瀏覽器</b>
            <span>送出預約</span>
          </div>
          <div className="arrow">
            送出預約
            <i>→</i>
          </div>
          <div className="node bad">
            <b>GitHub Pages</b>
            <span>只會送檔案，沒有程式接住</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s4">
        <h2>多一個角色：後端</h2>
        <div className="flow">
          <div className="node ">
            <b>瀏覽器</b>
            <span>前端</span>
          </div>
          <div className="arrow">
            送出預約
            <i>→</i>
          </div>
          <div className="node ok">
            <b>伺服器</b>
            <span>後端：照規則處理</span>
          </div>
        </div>
        <div className="note">GitHub Pages 只送網頁檔案；伺服器上的程式一直開著，等人送東西來</div>
      </section>
      {" "}
      <section id="s5">
        <h2>API：兩邊約好的格式</h2>
        <div className="flow">
          <div className="node ">
            <b>瀏覽器</b>
            <span>前端</span>
          </div>
          <div className="arrow">
            POST /api/reservations
            <i>→</i>
          </div>
          <div className="node key">
            <b>伺服器</b>
            <span>資料齊全嗎？額滿了嗎？</span>
          </div>
        </div>
        <div className="list">
          <div className="node ">
            <b>POST</b>
            <span>新增一筆</span>
          </div>
          <div className="node ">
            <b>GET</b>
            <span>拿資料</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s6">
        <h2>狀態碼：伺服器的回答</h2>
        <table>
          <tbody>
            <tr>
              <td>情況</td>
              <td>回應</td>
            </tr>
            <tr>
              <td>預約成功</td>
              <td>201</td>
            </tr>
            <tr>
              <td>沒填電話</td>
              <td>400 缺少電話</td>
            </tr>
            <tr>
              <td>額滿</td>
              <td>409</td>
            </tr>
          </tbody>
        </table>
      </section>
      {" "}
      <section id="s7">
        <h2>看第一個數字</h2>
        <div className="list">
          <div className="node ok">
            <b>2 開頭</b>
            <span>成功</span>
          </div>
          <div className="node key">
            <b>4 開頭</b>
            <span>請求有問題</span>
          </div>
          <div className="node bad">
            <b>5 開頭</b>
            <span>伺服器出錯</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s8">
        <h2>畫面放前端，規則放後端</h2>
        <div className="list">
          <div className="node ">
            <b>前端</b>
            <span>畫面、按鈕、排版。送到每個人的瀏覽器，誰都看得到</span>
          </div>
          <div className="node ok">
            <b>後端</b>
            <span>規則、秘密、別人的資料</span>
          </div>
        </div>
      </section>
      {" "}
      <div className="tail" />
      {" "}
    </>
  )
}
