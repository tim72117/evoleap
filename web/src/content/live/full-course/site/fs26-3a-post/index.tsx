// fs26-3a-post:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "粉絲專頁"
export { css, js }

export default function Fs263aPost() {
  return (
    <>
      {" "}
      <div className="page" data-v="post" data-hi="none" data-img="0" data-p="0" data-n="0" data-a="0">
        {" "}
        <nav>
          <button type="button" data-set="v=post">手動發文</button>
          <button type="button" data-set="v=note">步驟筆記</button>
          <button type="button" data-set="v=token">權杖</button>
          <button type="button" data-set="v=approve">草稿後台</button>
        </nav>
        {" "}
        <section data-if="v=post">
          {" "}
          <div className="ttl">建立貼文</div>
          <label className="f">
            內容
            <textarea id="text" />
          </label>
          <div className="row">
            <label className="f">
              連結
              <input id="link" />
            </label>
            <button className="btn" data-set="img=1">＋ 加入相片</button>
            <button className="btn o" data-set="p=1">發布</button>
          </div>
          <div className="card " data-if="img=1">已附上一張相片</div>
          <div className="card good" data-k="ok" data-if="p=1">已發布 · 剛剛</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=note">
          {" "}
          <div className="ttl">手動發文的步驟</div>
          <div className="col">
            <div className="card " data-k="s1" data-if="n=1|2|3|4">1. 打開 CHANGELOG 找新消息</div>
            <div className="card " data-k="s2" data-if="n=2|3|4">2. 改寫成貼文的口吻</div>
            <div className="card " data-k="s3" data-if="n=3|4">3. 挑一張圖、貼連結</div>
            <div className="card " data-k="s4" data-if="n=4">4. 登入粉專、貼上、按發布</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=token">
          {" "}
          <div className="ttl">這一步由你自己來</div>
          <div className="col">
            <div className="card " data-k="t1">
              到平台的開發者網站，用
              <b>你的帳號</b>
              建立應用程式
            </div>
            <div className="card " data-k="t2">取得粉專的權杖</div>
            <div className="card " data-k="t3">
              <div className="code">
                .env
                <br />
                PAGE_TOKEN=••••••••••••
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=approve">
          {" "}
          <div className="ttl">貼文草稿</div>
          <div className="sub">來源：CHANGELOG v1.8.0 · AI 起草</div>
          <div className="card ">
            新功能上線！現在可以在網站上直接預約取貨時段。週末名額有限。
            <div className="muted">附圖：預約畫面.png · 預定：明天 10:00</div>
          </div>
          <label className="f" style={{ marginTop: "6px" }}>
            在最後補一句
            <input id="add" />
          </label>
          <div className="row">
            <button className="btn o" data-set="a=1">核准並排程</button>
            <span className="tag y" data-if="a=0">待核准</span>
            <span className="tag g" data-k="st" data-if="a=1">已核准 · 明天 10:00 由程式發布</span>
          </div>
          <div className="card " data-k="chk">核對：日期價格 · 連結點得開 · 語氣像我們 · 沒有誇大</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="img=1" />
          <button data-set="p=1" />
          <button data-set="hi=ok" />
          <button data-set="v=note" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=s4" />
          <button data-set="v=token" />
          <button data-set="hi=t1" />
          <button data-set="hi=t3" />
          <button data-set="v=approve" />
          <button data-set="hi=chk" />
          <button data-set="a=1" />
          <button data-set="hi=st" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
