// fs9-3k-migrate:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "幫資料表動手術"
export { css, js }

export default function Fs93kMigrate() {
  return (
    <>
      {" "}
      <div className="page" data-v="wrong" data-hi="none" data-w="0" data-f="1" data-c="0" data-main="old" data-done="no" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=wrong">錯誤示範</button>
          <button type="button" data-set="v=mig">migration</button>
          <button type="button" data-set="v=copy">先在複本</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=wrong">
          {" "}
          <div className="ttl">正式資料庫</div>
          <div className="sub">members：已經有真的資料</div>
          <div data-if="w=0">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>name</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>王小姐</td>
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>陳先生</td>
                  <td>chen@example.com</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>林小姐</td>
                  <td>lin@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="w=1">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>chen@example.com</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>lin@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="w=2|3">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>nickname</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td />
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td />
                  <td>chen@example.com</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td />
                  <td>lin@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="line bad" data-k="gone" data-if="w=3" style={{ marginTop: "8px" }}>三個名字全不見了</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mig">
          {" "}
          <div className="ttl">把修改寫成檔案</div>
          <div className="sub">bakery / migrations</div>
          <div className="col">
            <div className="card" data-k="m1">
              <span className="mono">001_create_members.sql</span>
            </div>
          </div>
          <div data-if="f=2" style={{ marginTop: "8px" }}>
            <div className="col">
              <div className="card" data-k="m2">
                <span className="mono">002_rename_name_to_nickname.sql</span>
              </div>
            </div>
            <div className="code" data-k="sql">
              <div>ALTER TABLE members</div>
              <div>{"  RENAME COLUMN name TO nickname;"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=copy">
          {" "}
          <div className="ttl">先在複本上跑</div>
          <div className="h">正式資料庫 members</div>
          <div data-if="main=old">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>name</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>王小姐</td>
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>陳先生</td>
                  <td>chen@example.com</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>林小姐</td>
                  <td>lin@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="main=new">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>nickname</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>王小姐</td>
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>陳先生</td>
                  <td>chen@example.com</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>林小姐</td>
                  <td>lin@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="c=1|2|3" data-k="copy" style={{ marginTop: "8px" }}>
            <div className="h">複本 members_copy</div>
            <div data-if="c=1">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>name</th>
                    <th>email</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>王小姐</td>
                    <td>wang@example.com</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>陳先生</td>
                    <td>chen@example.com</td>
                  </tr>
                  <tr>
                    <td>3</td>
                    <td>林小姐</td>
                    <td>lin@example.com</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="c=2|3">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>nickname</th>
                    <th>email</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>王小姐</td>
                    <td>wang@example.com</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>陳先生</td>
                    <td>chen@example.com</td>
                  </tr>
                  <tr>
                    <td>3</td>
                    <td>林小姐</td>
                    <td>lin@example.com</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="line ok" data-k="chk" data-if="c=3" style={{ marginTop: "6px" }}>3 筆，名字都在 ✓</div>
          <div className="line ok" data-k="done" data-if="done=yes" style={{ marginTop: "6px" }}>正式資料庫：3 筆，完整 ✓</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">修改寫成依序編號的 migration</div>
            <div className="card" data-k="b">先在複本上跑，檢查筆數與內容</div>
            <div className="card" data-k="c">備份之後，才上正式資料庫</div>
            <div className="card" data-k="d">改名不是「刪掉再新增」：刪欄位會連資料一起刪</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">AI 說：</div>
          <div className="msg">我直接在正式資料庫跑 migration，應該沒問題。</div>
          <div className="card" data-k="ans" data-if="a=yes">請它先備份、在複本上跑、檢查筆數和內容，再上正式資料庫</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="w=1" />
          <button data-set="w=2" />
          <button data-set="w=3" />
          <button data-set="hi=gone" />
          <button data-set="v=mig" />
          <button data-set="hi=m1" />
          <button data-set="f=2" />
          <button data-set="hi=sql" />
          <button data-set="hi=m2" />
          <button data-set="v=copy" />
          <button data-set="c=1" />
          <button data-set="hi=copy" />
          <button data-set="c=2" />
          <button data-set="c=3" />
          <button data-set="hi=chk" />
          <button data-set="main=new" />
          <button data-set="done=yes" />
          <button data-set="hi=done" />
          <button data-set="c=0" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=c" />
          <button data-set="v=q" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
