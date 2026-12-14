// fs9-2k-split:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "把一張大表拆開"
export { css, js }

export default function Fs92kSplit() {
  return (
    <>
      {" "}
      <div className="page" data-v="big" data-hi="none" data-p="0" data-t="1" data-ph="old" data-a="no" data-w="no">
        {" "}
        <nav>
          <button type="button" data-set="v=big">大表</button>
          <button type="button" data-set="v=two">兩張表</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=big">
          {" "}
          <div className="ttl">訂單總表</div>
          <div className="sub">以前用試算表記</div>
          <table>
            <tbody>
              <tr>
                <th>日期</th>
                <th>客人</th>
                <th>電話</th>
                <th>品項</th>
                <th>數量</th>
              </tr>
              <tr data-k="r1">
                <td>11/01</td>
                <td>王小姐</td>
                <td>
                  <span data-if="p=0|1">0912-111-222</span>
                  <span data-if="p=2|3">0988-666-777</span>
                </td>
                <td>可頌</td>
                <td>2</td>
              </tr>
              <tr data-k="r2">
                <td>11/02</td>
                <td>陳先生</td>
                <td>0933-444-555</td>
                <td>肉桂捲</td>
                <td>1</td>
              </tr>
              <tr data-k="r3">
                <td>11/03</td>
                <td>王小姐</td>
                <td>
                  <span data-if="p=0|1">0912-111-222</span>
                  <span data-if="p=2|3">0988-666-777</span>
                </td>
                <td>鄉村麵包</td>
                <td>1</td>
              </tr>
              <tr data-k="r4">
                <td>11/05</td>
                <td>王小姐</td>
                <td>0912-111-222</td>
                <td>可頌</td>
                <td>3</td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="dup" data-if="p=1|2|3" style={{ marginTop: "8px" }}>同一支電話寫了三次</div>
          <div className="line bad" data-k="miss" data-if="p=3" style={{ marginTop: "8px" }}>第 4 列漏改了！同一個人有兩支電話</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">拆成兩張資料表</div>
          <div className="h">會員 members</div>
          <table>
            <tbody>
              <tr>
                <th>id</th>
                <th>name</th>
                <th>phone</th>
              </tr>
              <tr data-k="m1">
                <td>1</td>
                <td>王小姐</td>
                <td>
                  <span data-if="ph=old">0988-666-777</span>
                  <span data-if="ph=new">0911-000-123</span>
                </td>
              </tr>
              <tr data-k="m2">
                <td>2</td>
                <td>陳先生</td>
                <td>0933-444-555</td>
              </tr>
            </tbody>
          </table>
          <div data-if="t=2|3">
            <div className="h" style={{ marginTop: "8px" }}>訂單 orders</div>
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>member_id</th>
                  <th>date</th>
                  <th>item</th>
                  <th>qty</th>
                </tr>
                <tr data-k="o1 w">
                  <td>1</td>
                  <td>1</td>
                  <td>11/01</td>
                  <td>可頌</td>
                  <td>2</td>
                </tr>
                <tr data-k="o2">
                  <td>2</td>
                  <td>2</td>
                  <td>11/02</td>
                  <td>肉桂捲</td>
                  <td>1</td>
                </tr>
                <tr data-k="o3 w">
                  <td>3</td>
                  <td>1</td>
                  <td>11/03</td>
                  <td>鄉村麵包</td>
                  <td>1</td>
                </tr>
                <tr data-k="o4 w">
                  <td>4</td>
                  <td>1</td>
                  <td>11/05</td>
                  <td>可頌</td>
                  <td>3</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="card" data-k="rel" data-if="t=3" style={{ marginTop: "8px" }}>
            <span className="mono">orders.member_id → members.id</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">一件事只寫一次，其他地方用編號指過去</div>
            <div className="card" data-k="b">資料表・欄位・主鍵（獨一無二的編號）・關聯</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">會員表的主鍵</div>
          <div className="sub">可以直接用客人的名字嗎？</div>
          <table>
            <tbody>
              <tr>
                <th>id</th>
                <th>name</th>
                <th>phone</th>
              </tr>
              <tr data-k="q1">
                <td>1</td>
                <td>王小姐</td>
                <td>0911-000-123</td>
              </tr>
              <tr data-k="q2">
                <td>2</td>
                <td>王小姐</td>
                <td>0933-222-111</td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="ans" data-if="a=yes" style={{ marginTop: "8px" }}>主鍵要獨一無二、不會變：用編號 id</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="p=1" />
          <button data-set="hi=dup" />
          <button data-set="p=2" />
          <button data-set="hi=r1" />
          <button data-set="hi=r3" />
          <button data-set="p=3" />
          <button data-set="hi=r4" />
          <button data-set="v=two" />
          <button data-set="hi=m1" />
          <button data-set="t=2" />
          <button data-set="hi=o1" />
          <button data-set="t=3" />
          <button data-set="hi=rel" />
          <button data-set="w=yes" />
          <button data-set="w=no" />
          <button data-set="ph=new" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="v=q" />
          <button data-set="hi=q2" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
