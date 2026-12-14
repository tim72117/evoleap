// fs28-3a-token:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "建立權杖"
export { css, js }

export default function Fs283aToken() {
  return (
    <>
      {" "}
      <div className="page" data-v="token" data-hi="none">
        {" "}
        <section data-if="v=token">
          {" "}
          <div className="ttl">先準備最小權限的權杖</div>
          <div className="sub">這兩件事你自己做</div>
          <div className="col">
            <div className="card " data-k="t1">GitHub 權杖：範圍只選這個專案</div>
            <div className="card " data-k="t2">
              {"權限只勾 "}
              <b>Issue 讀取</b>
            </div>
            <div className="card " data-k="t3">
              資料庫另外建一個
              <b>唯讀</b>
              帳號
            </div>
            <div className="card " data-k="t4">
              <div className="code">
                .env
                <br />
                GITHUB_TOKEN=••••••
                <br />
                DB_READONLY_URL=••••••
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=token" />
          <button data-set="hi=t2" />
          <button data-set="hi=t4" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
