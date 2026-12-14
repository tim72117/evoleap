// fs20-2k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "不放鑰匙也能開門"
export { css, js }

export default function Fs202kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="alert" data-hi="none" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=alert">通知</button>
          <button type="button" data-set="v=old">舊做法</button>
          <button type="button" data-set="v=new">新做法</button>
          <button type="button" data-set="v=name">名字</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=alert">
          {" "}
          <div className="ttl">一封嚇人的通知</div>
          <div className="col t">
            <div className="card s bad" data-k="n1">
              <b>安全通知</b>
              <br />
              ⚠ 我們在一個公開的程式碼庫裡，發現了你專案的雲端金鑰 key.json。請立刻停用這把金鑰。
            </div>
            <div className="card s bad" data-k="n2">
              <b>雲端帳單</b>
              <br />
              這段期間，有人用這把金鑰開了 40 台主機。
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=old">
          {" "}
          <div className="ttl">舊做法：金鑰存在 GitHub</div>
          <div className="col t">
            <div className="card s" data-k="k">🔑 金鑰檔 key.json：存在 GitHub 的密碼欄位</div>
            <div className="card s" data-k="use">⚙ GitHub 每次部署拿出來用 → ☁ 雲端</div>
            <div className="card s" data-k="forever">⏳ 永久有效，不會自己過期</div>
            <div className="card s bad" data-k="thief" data-if="t=1">❓ 紀錄、誤推的檔案、離職同事的電腦……被複製了，你也不知道</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=new">
          {" "}
          <div className="ttl">出示身分，領臨時通行證</div>
          <div className="col t">
            <div className="card s" data-k="trust">🛂 Google 驗證站：只信任 komori/shop 這個專案</div>
            <div className="card s" data-k="s1">① GitHub 出示自己簽發的身分證明：我是 komori/shop</div>
            <div className="card s" data-k="s2">② 驗證站核對專案相符 ✓</div>
            <div className="card s" data-k="s3">③ 發臨時通行證，1 小時後自動失效</div>
            <div className="card s ok" data-k="s4">④ 拿通行證部署，全程沒有存任何金鑰檔</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=name">
          {" "}
          <div className="ttl">Workload Identity Federation</div>
          <div className="col t">
            <div className="card s" data-k="w">
              <b>Workload</b>
              ：在跑的程式（這裡是 GitHub Actions）
            </div>
            <div className="card s" data-k="i">
              <b>Identity</b>
              ：身分
            </div>
            <div className="card s" data-k="f">
              <b>Federation</b>
              ：兩邊互相信任
            </div>
            <div className="card s ok" data-k="all">讓 GitHub 用自己的身分，換到雲端的權限</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">沒有金鑰，就沒有金鑰外流</div>
          <div className="col t">
            <div className="card s" data-k="a">只信任指定的專案</div>
            <div className="card s" data-k="b">通行證會自己過期</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">別人複製了你的程式碼</div>
          <div className="col t">
            <div className="card s" data-k="x">他把整份專案放到自己的 GitHub，推送標籤</div>
            <div className="card s" data-k="y">能部署到你的雲端嗎？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>不行。驗證站只信任 komori/shop，別人的專案身分對不上</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=n1" />
          <button data-set="hi=n2" />
          <button data-set="hi=use" />
          <button data-set="v=old" />
          <button data-set="hi=k" />
          <button data-set="hi=forever" />
          <button data-set="t=1" />
          <button data-set="hi=thief" />
          <button data-set="hi=trust" />
          <button data-set="v=new" />
          <button data-set="hi=s1" />
          <button data-set="hi=s2" />
          <button data-set="hi=s3" />
          <button data-set="hi=s4" />
          <button data-set="hi=w" />
          <button data-set="v=name" />
          <button data-set="hi=i" />
          <button data-set="hi=f" />
          <button data-set="hi=all" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
