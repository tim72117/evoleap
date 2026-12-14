// fs18-3k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "點五下，還是打一行？"
export { css, js }

export default function Fs183kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="console" data-hi="none" data-c="0" data-g="0">
        {" "}
        <nav>
          <button type="button" data-set="v=console">主控台</button>
          <button type="button" data-set="v=cli">命令列</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=console">
          {" "}
          <div className="muted">☁ 雲端主控台・xiaosen-bakery-prod</div>
          {" "}
          <div data-if="c=0">
            <div className="ttl">首頁</div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="card s">專案資訊</div>
              <div className="card s">API</div>
              <div className="card s">帳單</div>
              <div className="card s">新聞</div>
            </div>
            <div className="chips" style={{ marginTop: "8px" }}>
              <button className="chip" data-set="c=1">☰ 選單</button>
            </div>
          </div>
          {" "}
          <div data-if="c=1">
            <div className="ttl">選單</div>
            <div className="col t">
              <div className="card s">首頁</div>
              <div className="card s">帳單</div>
              <div className="card s">Compute Engine</div>
              <button className="chip" data-set="c=2">Cloud Run</button>
              <div className="card s">Cloud SQL</div>
              <div className="card s">Secret Manager</div>
            </div>
          </div>
          {" "}
          <div data-if="c=2">
            <div className="ttl">Cloud Run ／ 服務</div>
            <button className="chip" data-set="c=3">bakery・asia-east1</button>
          </div>
          {" "}
          <div data-if="c=3">
            <div className="ttl">bakery</div>
            <div className="chips">
              <span className="card s">指標</span>
              <span className="card s">記錄</span>
              <button className="chip" data-set="c=4">變數與密鑰</button>
            </div>
          </div>
          {" "}
          <div data-if="c=4">
            <div className="ttl">變數與密鑰</div>
            <table data-k="env">
              <tbody>
                <tr>
                  <th>名稱</th>
                  <th>值</th>
                </tr>
                <tr>
                  <td>NODE_ENV</td>
                  <td>production</td>
                </tr>
                <tr>
                  <td>SHOP_NAME</td>
                  <td>小森烘焙</td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cli">
          {" "}
          <div className="ttl">命令列（CLI）</div>
          <div className="msg me">bakery 服務設定了哪些環境變數？</div>
          <div className="code" data-k="cmd" data-if="g=1">{"$ gcloud run services describe bakery --region asia-east1 \\\n  --format='value(spec.template.spec.containers[0].env)'\nNODE_ENV=production\nSHOP_NAME=小森烘焙"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">比一比</div>
          <div className="col t">
            <div className="card " data-k="c">主控台：給人看，好瀏覽</div>
            <div className="card " data-k="l">命令列：給 AI 做，好重複、有紀錄</div>
            <div className="card " data-k="o">登入授權：由你在瀏覽器按</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="c=1" />
          <button data-set="c=2" />
          <button data-set="c=3" />
          <button data-set="c=4" />
          <button data-set="hi=env" />
          <button data-set="v=cli" />
          <button data-set="g=1" />
          <button data-set="hi=cmd" />
          <button data-set="hi=l" />
          <button data-set="v=end" />
          <button data-set="hi=o" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
