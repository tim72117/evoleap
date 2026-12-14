// fs16-2a-dash:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "部署平台 · 新增專案"
export { css, js }

export default function Fs162aDash() {
  return (
    <>
      {" "}
      <div className="page" data-v="new" data-hi="none" data-perm="0">
        {" "}
        <nav>
          <button type="button" data-set="v=new">步驟 1</button>
          <button type="button" data-set="v=auth">授權</button>
          <button type="button" data-set="v=list">儲存庫</button>
          <button type="button" data-set="v=conf">設定</button>
          <button type="button" data-set="v=done">完成</button>
        </nav>
        {" "}
        <section data-if="v=new">
          {" "}
          <div className="ttl">建立第一個專案</div>
          <div className="sub">要從 Git 自動部署，先讓平台讀得到你的儲存庫</div>
          <div className="card" data-k="connect">
            <div>第 1 步：連接 Git 帳號</div>
            <div className="chips" style={{ margin: "8px 0 0" }}>
              <button className="chip" data-set="v=auth">用 GitHub 連接</button>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=auth">
          {" "}
          <div className="ttl">「部署平台」想要存取你的帳號</div>
          <div className="sub">GitHub · 授權第三方應用程式</div>
          <div className="card" data-k="oauth">
            讀取你選擇的儲存庫內容
            <br />
            在儲存庫上建立部署狀態
          </div>
          <div className="card" data-k="you">這一步是你的帳號授權，由你自己確認、按下</div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="v=list">授權</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">選擇儲存庫</div>
          <div className="sub">平台只看得到你授權的儲存庫</div>
          <div className="col">
            <div className="card repo" data-k="bk" data-if="perm=1">
              {"xiaosen-dev/bakery "}
              <button className="chip" data-set="v=conf">匯入</button>
            </div>
            <div className="card repo">xiaosen-dev/notes</div>
            <div className="card repo">xiaosen-dev/practice</div>
            <div className="card" data-k="perm" data-if="perm=0">
              {"找不到 bakery? "}
              <button className="chip" data-set="perm=1">調整 GitHub 權限</button>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=conf">
          {" "}
          <div className="ttl">設定 bakery</div>
          <div className="col">
            <div className="card">專案名稱：bakery</div>
            <div className="card">
              正式分支：
              <b>main</b>
            </div>
            <div className="card">建置指令：（純 HTML，不用填）</div>
            <div className="card" data-k="out">
              輸出資料夾：
              <b>/</b>
            </div>
          </div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="v=done">儲存並部署</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=done">
          {" "}
          <div className="ttl">bakery</div>
          <div className="card" data-k="pill">
            <span className="tag g">● 部署成功</span>
            <div>
              正式網址
              <br />
              <b className="mono">https://bakery-7ka.pages.dev</b>
            </div>
          </div>
          <div className="card">之後每次 push 到 main 就會自動部署；其他分支會有預覽網址</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=connect" />
          <button data-set="v=auth" />
          <button data-set="hi=you" />
          <button data-set="v=list" />
          <button data-set="hi=perm" />
          <button data-set="perm=1" />
          <button data-set="hi=bk" />
          <button data-set="v=conf" />
          <button data-set="hi=out" />
          <button data-set="v=done" />
          <button data-set="hi=pill" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
