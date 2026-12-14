// sw101-email:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "改一個 email"
export { css, js }

export default function Sw101Email() {
  return (
    <>
      {" "}
      <div className="wrap" data-s="0">
        {" "}
        <div className="head">
          {" "}
          <h1>小安的網站：同一個 email，出現在三頁</h1>
          {" "}
          <div className="btns">
            <button id="edit">改首頁的 email</button>
            <button id="check">看看其他頁</button>
          </div>
          {" "}
        </div>
        {" "}
        <div className="pages">
          {" "}
          <div className="pg" id="pg-index">
            {" "}
            <div className="pt">index.html · 首頁頁尾</div>
            {" "}
            <div className="body">
              <div className="blk" />
              <div className="blk s" />
              {" "}
              <div className="foot">
                聯絡我：
                <span className="mail">
                  <span className="o">an.lin@mail.com</span>
                  <span className="n">hello@an.dev</span>
                </span>
              </div>
            </div>
            {" "}
            <div className="flag">✓ 改好了</div>
            {" "}
          </div>
          {" "}
          <div className="pg stale" id="pg-contact">
            {" "}
            <div className="pt">contact.html · 聯絡頁</div>
            {" "}
            <div className="body">
              <div className="blk s" />
              {" "}
              <div className="line">
                Email：
                <span className="mail">an.lin@mail.com</span>
              </div>
              {" "}
              <div className="mbtn">
                {"寄信給我 "}
                <small>mailto:an.lin@mail.com</small>
              </div>
            </div>
            {" "}
            <div className="flag">✕ 還是舊的（2 處）</div>
            {" "}
          </div>
          {" "}
          <div className="pg stale" id="pg-about">
            {" "}
            <div className="pt">about.html · 關於我</div>
            {" "}
            <div className="body">
              <div className="blk" />
              {" "}
              <div className="line">
                {"想合作的話，寫信到 "}
                <span className="mail">an.lin@mail.com</span>
              </div>
              <div className="blk s" />
            </div>
            {" "}
            <div className="flag">✕ 還是舊的</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="mainjs">
          {" "}
          <div className="pt">main.js · 420 行，一個檔案管了 5 件事</div>
          {" "}
          <div className="jobs">
            <span>導覽列</span>
            <span>作品列表</span>
            <span>文章日期</span>
            <span>
              {"聯絡表單 "}
              <small>送出成功：「已寄到 an.lin@mail.com」</small>
            </span>
            <span>深色模式</span>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
