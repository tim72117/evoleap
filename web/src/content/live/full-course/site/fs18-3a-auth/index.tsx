// fs18-3a-auth:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "帳號登入"
export { css, js }

export default function Fs183aAuth() {
  return (
    <>
      {" "}
      <div className="page" data-v="pick" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=pick">選帳號</button>
          <button type="button" data-set="v=allow">授權</button>
          <button type="button" data-set="v=done">完成</button>
        </nav>
        {" "}
        <section data-if="v=pick">
          {" "}
          <div className="muted">帳號登入</div>
          <div className="ttl">選擇帳號</div>
          <div className="sub">以繼續前往「Google Cloud SDK」</div>
          <button className="chip" data-set="v=allow">you@gmail.com</button>
          <div className="card s" style={{ marginTop: "8px" }}>使用其他帳號</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=allow">
          {" "}
          <div className="muted">you@gmail.com</div>
          <div className="ttl">Google Cloud SDK 想要存取你的帳號</div>
          <div className="card s">查看及管理你的 Google Cloud 資料與專案</div>
          <div className="card s" data-k="note" style={{ marginTop: "6px" }}>
            {"確認是你自己剛執行的 "}
            <span className="mono">gcloud auth login</span>
            {" 才按允許。這一步由你按。"}
          </div>
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="btn o">取消</button>
            <button className="btn" data-set="v=done">允許</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=done">
          {" "}
          <div className="card big ok">✓ 你已完成 Google Cloud SDK 的驗證</div>
          <div className="card s" style={{ marginTop: "8px" }}>可以關閉這個分頁，回到終端機。</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=pick" />
          <button data-set="v=allow" />
          <button data-set="hi=note" />
          <button data-set="v=done" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
