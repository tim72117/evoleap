// fs18-5k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "雲端服務的開關與上限"
export { css, js }

export default function Fs185kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="api" data-hi="none" data-r="0" data-a="0" data-b="0" data-m="0">
        {" "}
        <nav>
          <button type="button" data-set="v=api">API 開關</button>
          <button type="button" data-set="v=quota">配額</button>
          <button type="button" data-set="v=use">用量</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=api">
          {" "}
          <div className="muted">☁ 雲端主控台</div>
          <div className="ttl">API 與服務</div>
          <div className="col t" data-k="list">
            <div className="row" data-k="run">
              <span className="va">
                Cloud Run
                <div className="muted">run.googleapis.com</div>
              </span>
              <b data-if="r=1">開</b>
              <span data-if="r=0">關</span>
            </div>
            <div className="row" data-k="ar">
              <span className="va">
                Artifact Registry
                <div className="muted">artifactregistry.googleapis.com</div>
              </span>
              <b data-if="a=1">開</b>
              <span data-if="a=0">關</span>
            </div>
            <div className="row" data-k="bd">
              <span className="va">
                Cloud Build
                <div className="muted">cloudbuild.googleapis.com</div>
              </span>
              <b data-if="b=1">開</b>
              <span data-if="b=0">關</span>
            </div>
            <div className="row" data-k="maps">
              <span className="va">
                地圖 API
                <div className="muted">maps-backend.googleapis.com</div>
              </span>
              <b data-if="m=1">開</b>
              <span data-if="m=0">關</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=quota">
          {" "}
          <div className="ttl">配額：上限</div>
          <table>
            <tbody>
              <tr>
                <th>項目</th>
                <th>用量／上限</th>
              </tr>
              <tr>
                <td>Cloud Run 每區執行個體</td>
                <td>3／100</td>
              </tr>
              <tr>
                <td>Cloud SQL 每分鐘管理操作</td>
                <td>15／180</td>
              </tr>
              <tr>
                <td>Secret 每分鐘讀取</td>
                <td>40／90,000</td>
              </tr>
              <tr data-k="hot">
                <td>地圖 API 每天請求（你設的）</td>
                <td>
                  <b>920／1,000</b>
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=use">
          {" "}
          <div className="ttl">用量：實際被呼叫幾次</div>
          <table>
            <tbody>
              <tr>
                <th>最近 7 天</th>
                <th>請求數</th>
              </tr>
              <tr>
                <td>週一到週五</td>
                <td>▂▂▃▂▃</td>
              </tr>
              <tr data-k="we">
                <td>週末</td>
                <td>
                  <b>▆▇</b>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="card s" data-k="bill" style={{ marginTop: "8px" }}>用量暴增，帳單也會跟著漲</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三個名詞</div>
          <div className="col t">
            <div className="card " data-k="a">API：服務的開關</div>
            <div className="card " data-k="q">配額：上限</div>
            <div className="card " data-k="u">用量：實際用了多少</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="r=1" />
          <button data-set="hi=run" />
          <button data-set="a=1" />
          <button data-set="hi=ar" />
          <button data-set="b=1" />
          <button data-set="hi=bd" />
          <button data-set="hi=maps" />
          <button data-set="v=quota" />
          <button data-set="hi=hot" />
          <button data-set="hi=we" />
          <button data-set="v=use" />
          <button data-set="hi=bill" />
          <button data-set="hi=a" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
