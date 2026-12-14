// fs10-4k-launch:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "上線前的兩件事"
export { css, js }

export default function Fs104kLaunch() {
  return (
    <>
      {" "}
      <div className="page" data-v="vault" data-hi="none" data-n="0" data-m="0" data-three="no" data-p="none" data-need="no" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=vault">機密</button>
          <button type="button" data-set="v=more">權限與版本</button>
          <button type="button" data-set="v=privacy">隱私權</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=vault">
          {" "}
          <div className="ttl">機密管理服務：雲端的保險箱</div>
          <div className="sub">例如 Secret Manager</div>
          <div className="nodes">
            <div className="node" data-k="you">
              你
              <small>或部署流程</small>
            </div>
            <div className="node" data-k="vt">
              保險箱
              <small />
            </div>
            <div className="node" data-k="run">
              正式伺服器
              <small>Cloud Run</small>
            </div>
          </div>
          <div className="line key" data-k="n1" data-if="n=1|2|3|4">
            <span className="who">你 → 保險箱</span>
            存入 SESSION_SECRET、DATABASE_URL
          </div>
          <div className="line " data-k="n2" data-if="n=2|3|4">
            <span className="who">伺服器 → 保險箱</span>
            啟動時：給我 SESSION_SECRET
          </div>
          <div className="line ok" data-k="n3" data-if="n=3|4">
            <span className="who">保險箱</span>
            檢查：這台伺服器有權限 → 給（不寫進檔案）
          </div>
          <div className="line " data-k="n4" data-if="n=4">
            <span className="who">存取紀錄</span>
            11/09 10:02 正式伺服器讀取
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=more">
          {" "}
          <div className="ttl">比傳 .env 多了什麼</div>
          <div style={{ marginBottom: "8px" }}>
            <div className="line bad" data-k="m1" data-if="m=1|2|3">
              <span className="who">其他程式 → 保險箱</span>
              給我資料庫密碼
            </div>
            <div className="line bad" data-k="m2" data-if="m=2|3">
              <span className="who">保險箱 → 其他程式</span>
              403 沒有權限
            </div>
            <div className="line warn" data-k="m3" data-if="m=3">
              <span className="who">你 → 保險箱</span>
              SESSION_SECRET 換成第 2 版
            </div>
          </div>
          <div className="card" data-k="three" data-if="three=yes">權限控管・版本・存取紀錄</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=privacy">
          {" "}
          <div className="ttl">隱私權政策要回答什麼</div>
          <div className="sub">bakery.example/privacy</div>
          <div className="chips">
            <button className="chip" data-set="p=q1">收集什麼</button>
            <button className="chip" data-set="p=q2">拿來做什麼</button>
            <button className="chip" data-set="p=q3">給了誰</button>
            <button className="chip" data-set="p=q4">存多久</button>
            <button className="chip" data-set="p=q5">怎麼刪除</button>
            <button className="chip" data-set="p=q6">找誰問</button>
          </div>
          <div className="card" data-k="pa" data-if="p=q1">
            <div className="big">收集什麼</div>
            <div>用 Google 登入拿到 email、名字、大頭貼；下訂單還有電話</div>
          </div>
          <div className="card" data-k="pa" data-if="p=q2">
            <div className="big">拿來做什麼</div>
            <div>處理訂單、通知取貨；沒寫到的用途不做</div>
          </div>
          <div className="card" data-k="pa" data-if="p=q3">
            <div className="big">給了誰</div>
            <div>Google 和金流服務</div>
          </div>
          <div className="card" data-k="pa" data-if="p=q4">
            <div className="big">存多久</div>
            <div>刪除帳號後多久刪資料；依法要保留的交易紀錄另外說明</div>
          </div>
          <div className="card" data-k="pa" data-if="p=q5">
            <div className="big">怎麼刪除</div>
            <div>客人能查詢、更正、刪除自己的資料</div>
          </div>
          <div className="card" data-k="pa" data-if="p=q6">
            <div className="big">找誰問</div>
            <div>留一個聯絡方式</div>
          </div>
          <div className="card" data-k="need" data-if="need=yes" style={{ marginTop: "8px" }}>六個問題都回答到，再請懂法規的人看過</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">正式機密：放保險箱（權限、版本、存取紀錄）</div>
            <div className="card" data-k="b">隱私權政策：收集什麼、做什麼、給了誰、存多久、怎麼刪、找誰問</div>
            <div className="card" data-k="c">功能改了，政策也要跟著檢查</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">新增「用手機號碼收簡訊通知」</div>
          <div className="sub">隱私權政策要不要改？</div>
          <table>
            <tbody>
              <tr>
                <th>問題</th>
                <th>有沒有變</th>
              </tr>
              <tr data-k="c1">
                <td>收集什麼</td>
                <td>
                  <span data-if="a=yes">多了手機號碼</span>
                </td>
              </tr>
              <tr data-k="c2">
                <td>給了誰</td>
                <td>
                  <span data-if="a=yes">多了簡訊服務商</span>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="ans" data-if="a=yes" style={{ marginTop: "8px" }}>要更新</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=vault" />
          <button data-set="hi=vt" />
          <button data-set="n=1" />
          <button data-set="hi=n1" />
          <button data-set="n=2" />
          <button data-set="hi=n2" />
          <button data-set="n=3" />
          <button data-set="hi=n3" />
          <button data-set="n=4" />
          <button data-set="hi=n4" />
          <button data-set="v=more" />
          <button data-set="m=1" />
          <button data-set="m=2" />
          <button data-set="hi=m2" />
          <button data-set="m=3" />
          <button data-set="hi=m3" />
          <button data-set="three=yes" />
          <button data-set="hi=three" />
          <button data-set="v=privacy" />
          <button data-set="p=q1" />
          <button data-set="p=q2" />
          <button data-set="p=q3" />
          <button data-set="p=q4" />
          <button data-set="p=q5" />
          <button data-set="p=q6" />
          <button data-set="need=yes" />
          <button data-set="hi=need" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
