// fs18-4k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "誰，拿哪一串鑰匙？"
export { css, js }

export default function Fs184kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="one" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=one">一句話</button>
          <button type="button" data-set="v=role">角色</button>
          <button type="button" data-set="v=sa">服務帳號</button>
          <button type="button" data-set="v=owner">萬能鑰匙</button>
          <button type="button" data-set="v=min">最小權限</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=one">
          {" "}
          <div className="ttl">誰，拿哪一串鑰匙？</div>
          <div className="col t">
            <div className="card " data-k="s">
              <span className="big">誰 ＋ 拿哪個角色 ＋ 對哪個專案</span>
            </div>
            <div className="card s" data-k="iam">IAM：身分與存取管理</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=role">
          {" "}
          <div className="ttl">角色＝一串鑰匙</div>
          <div className="col t">
            <div className="card " data-k="r">
              <b>Cloud Run 開發者</b>
              <br />
              🔑 部署網站
              <br />
              🔑 看網站設定
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sa">
          {" "}
          <div className="ttl">服務帳號：機器人員工</div>
          <div className="col t">
            <div className="card " data-k="bot">🤖 deployer：給程式用的帳號</div>
            <div className="card s" data-k="why">
              你是擁有者，什麼都能做
              <br />
              程式借你的身分＝拿著萬能鑰匙
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=owner">
          {" "}
          <div className="ttl">擁有者（Owner）</div>
          <div className="col t">
            <div className="card " data-k="k">🔑 部署　🔑 刪資料庫　🔑 看帳單　🔑 改權限　🔑 開任何服務</div>
            <div className="card s bad" data-k="leak">鑰匙外洩（例如 push 到 GitHub）：別人什麼都能做，帳單算你的</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=min">
          {" "}
          <div className="ttl">deployer 只拿三串</div>
          <div className="col t">
            <div className="card s" data-k="t">🔑 Cloud Run 開發者</div>
            <div className="card s" data-k="t">🔑 映像檔寫入者</div>
            <div className="card s" data-k="t">🔑 服務帳號使用者</div>
            <div className="card s ok" data-k="safe">
              外洩時：最多只能部署網站
              <br />
              刪不了資料、看不到帳單
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">最小權限</div>
          <div className="col t">
            <div className="card " data-k="f">誰＋角色＋哪個專案</div>
            <div className="card " data-k="l">程式用服務帳號，只給需要的鑰匙</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=s" />
          <button data-set="hi=r" />
          <button data-set="v=role" />
          <button data-set="hi=bot" />
          <button data-set="v=sa" />
          <button data-set="hi=why" />
          <button data-set="hi=k" />
          <button data-set="v=owner" />
          <button data-set="hi=leak" />
          <button data-set="hi=t" />
          <button data-set="v=min" />
          <button data-set="hi=safe" />
          <button data-set="hi=l" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
