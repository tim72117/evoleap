// lt-life-tools-t3-3-chores:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "你的那一件瑣事"
export { css, js }

export default function LtLifeToolsT33Chores() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="tabs">
          <button className="tab" data-go="1">別人的瑣事</button>
          <button className="tab" data-go="2">你的那一件</button>
          <button className="tab" data-go="3">適不適合</button>
          <button className="tab" data-go="4">太大就縮小</button>
        </div>
        {" "}
        <div className="cards">
          {" "}
          <div className="cd r1">
            <b>每月對帳</b>
            <span>把銀行明細和收據對一遍</span>
          </div>
          {" "}
          <div className="cd r1">
            <b>排值日表</b>
            <span>每週輪一次，誰都不想多排</span>
          </div>
          {" "}
          <div className="cd r1">
            <b>整理會議紀錄</b>
            <span>把重點和待辦挑出來</span>
          </div>
          {" "}
          <div className="cd r1 drink">
            <b>團購飲料</b>
            <span>抄訊息、合併杯數、算錢</span>
          </div>
          {" "}
          <div className="cd blank r2">
            <b>？</b>
            <span>你的那一件是什麼？</span>
          </div>
          {" "}
        </div>
        {" "}
        <div className="sentence r2">我每【多久】要【做什麼】，每次都要【花時間在哪】</div>
        {" "}
        <div className="checks r3">
          {" "}
          <div className="ck">✓ 常常重複</div>
          <div className="ck">✓ 每次步驟差不多</div>
          <div className="ck">✓ 輸入是可以貼上的文字或數字</div>
          <div className="ck">✓ 結果自己看得懂、驗得了</div>
          {" "}
        </div>
        {" "}
        <div className="shrink r4">
          {" "}
          <div className="big">
            大家一起填的報名表
            <small>要伺服器、登入、多人共用資料</small>
          </div>
          {" "}
          <div className="to">縮小成 ⟶</div>
          {" "}
          <div className="small">
            自己貼上報名名單，
            <br />
            自己看統計
            <small>只用瀏覽器就做得到</small>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
