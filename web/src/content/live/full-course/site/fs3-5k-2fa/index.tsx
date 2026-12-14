// fs3-5k-2fa:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳號安全"
export { css, js }

export default function Fs35k2fa() {
  return (
    <>
      {" "}
      <div className="page" data-v="chat" data-hi="none" data-n="0" data-k="1">
        {" "}
        <nav>
          <button type="button" data-set="v=chat">出事了</button>
          <button type="button" data-set="v=how">兩道鎖</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=chat">
          {" "}
          <div className="sub">週末早上 · 阿明</div>
          {" "}
          <div className="msg" data-if="n=1|2|3">欸，你剛剛私訊我那個「免費課程」連結是什麼？</div>
          {" "}
          <div className="msg me" data-if="n=2|3">我沒有傳啊？</div>
          {" "}
          <div className="msg" data-if="n=3" data-k="alarm">你的帳號一直在發，好幾個朋友都收到了，快去看！</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=how">
          {" "}
          <div className="chips">
            <button className="chip" data-set="k=1">只有密碼</button>
            <button className="chip" data-set="k=2">雙重驗證</button>
            <button className="chip" data-set="k=3">手機掉了</button>
            <button className="chip" data-set="k=4">密碼管理器</button>
          </div>
          {" "}
          <div className="col" data-if="k=1">
            {" "}
            <div className="card" data-k="who">🕵️ 壞人：從別的網站外洩名單拿到你的密碼</div>
            {" "}
            <div className="card">
              🔒 第一道：密碼
              <span className="tag r">被打開了</span>
            </div>
            {" "}
            <div className="card" data-k="lost">
              🏠 你的帳號
              <div className="muted">GitHub 程式碼被刪、雲端帳單被盜刷</div>
            </div>
          </div>
          {" "}
          <div className="col" data-if="k=2">
            {" "}
            <div className="card">
              🔒 第一道：密碼
              <span className="tag r">被打開了</span>
            </div>
            {" "}
            <div className="card" data-k="d2">
              📱 第二道：手機上的驗證碼
              <div>
                <b>擋住！</b>
                他沒有你的手機
              </div>
            </div>
            {" "}
            <div className="card">
              {"🏠 你的帳號 "}
              <span className="tag g">安全 ✓</span>
            </div>
          </div>
          {" "}
          <div className="col" data-if="k=3">
            {" "}
            <div className="card">📱 手機不見了…</div>
            {" "}
            <div className="card" data-k="d3">
              🧾 備用鑰匙：恢復碼
              <div className="muted">印出來收好，每一組只能用一次</div>
            </div>
            {" "}
            <div className="card">🏠 用一組開一次門</div>
          </div>
          {" "}
          <div className="col" data-if="k=4">
            {" "}
            <div className="card" data-k="vault">
              <b>🔐 密碼管理器</b>
              {"：只要記一個主密碼\n"}
              <div className="mono">
                github.com　k7#Qp2!xLm9w
                <br />
                {"google.com　Zr4@uT8&bN1e"}
                <br />
                雲端平台　9vW!c3Ls#Xq0
              </div>
            </div>
            {" "}
            <div className="card muted">每個網站一組不一樣的亂碼：一個外洩，其他照樣安全</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">密碼 ＋ 手機 ＋ 備用鑰匙</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card">雙重驗證：擋住壞人</div>
            {" "}
            <div className="card">恢復碼：救你自己</div>
            {" "}
            <div className="card">密碼管理器：每組密碼都不同</div>
            {" "}
            <div className="card" data-k="no">
              <b>驗證碼、恢復碼、密碼</b>
              只放密碼管理器，不貼給 AI、不存在專案資料夾
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=chat" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=alarm" />
          <button data-set="v=how" />
          <button data-set="hi=who" />
          <button data-set="hi=lost" />
          <button data-set="k=2" />
          <button data-set="hi=none" />
          <button data-set="hi=d2" />
          <button data-set="k=3" />
          <button data-set="hi=d3" />
          <button data-set="k=4" />
          <button data-set="hi=vault" />
          <button data-set="v=end" />
          <button data-set="hi=no" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
