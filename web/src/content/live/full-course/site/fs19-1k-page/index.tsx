// fs19-1k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "把網站裝進便當盒"
export { css, js }

export default function Fs191kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="say" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=say">一句話</button>
          <button type="button" data-set="v=env">兩台電腦</button>
          <button type="button" data-set="v=df">Dockerfile</button>
          <button type="button" data-set="v=img">映像檔</button>
          <button type="button" data-set="v=run">容器</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=say">
          {" "}
          <div className="ttl">工程師最常說的一句話</div>
          <div className="msg big" data-k="q">奇怪，在我電腦上明明可以跑啊！</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=env">
          {" "}
          <div className="ttl">環境不一樣</div>
          <div className="col t">
            <div className="card s ok" data-k="mine">
              <b>你的電腦</b>
              <br />
              Node 22 ✓　套件 ✓　設定 ✓
            </div>
            <div className="card s bad" data-k="cloud">
              <b>雲端的電腦</b>
              <br />
              Node 18 ✗　少套件 ✗　沒設定 ✗
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=df">
          {" "}
          <div className="ttl">Dockerfile＝食譜</div>
          <div className="code" data-k="df">{"FROM node:22-slim   # 墊什麼\nWORKDIR /app\nCOPY package*.json ./  # 套件清單\nRUN npm ci          # 裝好套件\nCOPY . .            # 放進程式\nCMD [\"node\",\"server.js\"]  # 怎麼開"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=img">
          {" "}
          <div className="ttl">映像檔＝封好的便當</div>
          <div className="col t">
            <div className="card s" data-k="l">你的程式</div>
            <div className="card s" data-k="l">套件</div>
            <div className="card s" data-k="l">Node 22</div>
            <div className="card s" data-k="l">精簡的作業系統</div>
          </div>
          <div className="muted" style={{ marginTop: "6px" }}>封好後內容不變，可以複製、上傳</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=run">
          {" "}
          <div className="ttl">容器＝打開來跑</div>
          <div className="col t">
            <div className="card " data-k="cmd">
              <span className="mono">docker run</span>
              {" 📦 → 🍱 🍱 🍱"}
            </div>
            <div className="card s" data-k="same">💻 你的電腦 ✓　☁ Cloud Run ✓　🖥 朋友的電腦 ✓</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">食譜、便當、打開來吃</div>
          <div className="col t">
            <div className="card " data-k="a">Dockerfile（食譜）</div>
            <div className="card " data-k="b">映像檔（便當）</div>
            <div className="card " data-k="c">容器（打開來跑）</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=q" />
          <button data-set="hi=mine" />
          <button data-set="v=env" />
          <button data-set="hi=cloud" />
          <button data-set="v=df" />
          <button data-set="hi=df" />
          <button data-set="v=img" />
          <button data-set="hi=l" />
          <button data-set="hi=cmd" />
          <button data-set="v=run" />
          <button data-set="hi=same" />
          <button data-set="hi=a" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
