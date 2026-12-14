// fs10-1k-login:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "登入在做什麼"
export { css, js }

export default function Fs101kLogin() {
  return (
    <>
      {" "}
      <div className="page" data-v="users" data-hi="none" data-leak="no" data-hs="no" data-h="0" data-x="0" data-ho="no" data-a="no">
        {" "}
        <nav>
          <button type="button" data-set="v=users">資料庫</button>
          <button type="button" data-set="v=hash">雜湊</button>
          <button type="button" data-set="v=sess">session</button>
          <button type="button" data-set="v=only">HttpOnly</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=users">
          {" "}
          <div className="ttl">users 會員帳號</div>
          <div data-if="hs=no">
            <div className="ttl" />
            <div className="sub">如果密碼這樣存……</div>
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>email</th>
                  <th>password</th>
                </tr>
                <tr data-k="u1">
                  <td>1</td>
                  <td>an@example.com</td>
                  <td>croissant88</td>
                </tr>
                <tr data-k="u2">
                  <td>2</td>
                  <td>chen@example.com</td>
                  <td>123456</td>
                </tr>
                <tr data-k="u3">
                  <td>3</td>
                  <td>lin@example.com</td>
                  <td>123456</td>
                </tr>
              </tbody>
            </table>
            <div className="line bad" data-k="leak" data-if="leak=yes" style={{ marginTop: "8px" }}>外流 = 密碼全被看光</div>
          </div>
          <div data-if="hs=yes">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>email</th>
                  <th>password_hash</th>
                </tr>
                <tr data-k="h1">
                  <td>1</td>
                  <td>an@example.com</td>
                  <td>
                    <span className="mono">$2b$12$Kx9fQ…</span>
                  </td>
                </tr>
                <tr data-k="h2">
                  <td>2</td>
                  <td>chen@example.com</td>
                  <td>
                    <span className="mono">$2b$12$m3Lp0…</span>
                  </td>
                </tr>
                <tr data-k="h3">
                  <td>3</td>
                  <td>lin@example.com</td>
                  <td>
                    <span className="mono">$2b$12$Zq81x…</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="line ok" data-k="safe" style={{ marginTop: "8px" }}>外流也看不出密碼 ✓</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hash">
          {" "}
          <div className="ttl">雜湊：像果汁機</div>
          <div className="sub">打碎了就變不回來</div>
          <div className="nodes">
            <div className="node" data-k="pw">
              croissant88
              <small>原本的密碼</small>
            </div>
            <div className="node" data-k="mix">
              雜湊
              <small>bcrypt</small>
            </div>
            <div className="node" data-k="out">
              $2b$12$Kx9…
              <small>存這個</small>
            </div>
          </div>
          <div className="line " data-k="h1" data-if="h=1|2|3|4">
            <span className="who">密碼 → 雜湊 → 亂碼</span>
            同樣的密碼能拿來比對
          </div>
          <div className="line bad" data-k="h2" data-if="h=2|3|4">
            <span className="who">亂碼 → 密碼？</span>
            推不回去，這條路不通
          </div>
          <div className="line key" data-k="h3" data-if="h=3|4">
            <span className="who">加鹽</span>
            每個人加一撮隨機的「鹽」，亂碼各不相同
          </div>
          <div className="line ok" data-k="h4" data-if="h=4">
            <span className="who">登入時</span>
            把輸入的密碼再打一次，比對亂碼
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sess">
          {" "}
          <div className="ttl">登入之後：號碼牌</div>
          <div className="sub">session</div>
          <div className="nodes">
            <div className="node" data-k="br">
              瀏覽器
              <small />
            </div>
            <div className="node" data-k="sv">
              伺服器
              <small />
            </div>
            <div className="node" data-k="st">
              session 紀錄
              <small>號碼牌 → 會員</small>
            </div>
          </div>
          <div data-if="x=1|2|3|4">
            <div className="line " data-k="x1" data-if="x=1|2|3|4">
              <span className="who">瀏覽器 → 伺服器</span>
              email＋密碼 → 比對雜湊：正確
            </div>
            <div className="line key" data-k="x2" data-if="x=2|3|4">
              <span className="who">伺服器 → 紀錄</span>
              號碼牌 7f3c… → 小安
            </div>
            <div className="line key" data-k="x3" data-if="x=3|4">
              <span className="who">伺服器 → 瀏覽器</span>
              Set-Cookie: sid=7f3c…
            </div>
            <div className="line ok" data-k="x4" data-if="x=4">
              <span className="who">之後每個請求</span>
              看訂單＋cookie → 7f3c… 是小安
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=only">
          {" "}
          <div className="ttl">別讓網頁的程式偷看</div>
          <div className="nodes">
            <div className="node" data-k="evil">
              惡意程式
              <small>混進網頁</small>
            </div>
            <div className="node" data-k="br2">
              瀏覽器
              <small>保管 cookie</small>
            </div>
          </div>
          <div className="line bad" data-k="steal">惡意程式 → 讀 document.cookie</div>
          <div className="line ok" data-k="ho" data-if="ho=yes">HttpOnly：網頁的程式讀不到；再加 Secure，只走加密連線</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">今天的重點</div>
          <div className="col">
            <div className="card" data-k="a">存雜湊，不存密碼；鹽讓同樣的密碼有不同的亂碼</div>
            <div className="card" data-k="b">登入後發號碼牌（session）</div>
            <div className="card" data-k="c">cookie 設 HttpOnly</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">客人忘記密碼</div>
          <div className="sub">請你「查一下他的密碼是什麼」</div>
          <table>
            <tbody>
              <tr>
                <th>email</th>
                <th>password_hash</th>
              </tr>
              <tr data-k="qh">
                <td>an@example.com</td>
                <td>
                  <span className="mono">$2b$12$Kx9fQ…</span>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="card" data-k="ans" data-if="a=yes" style={{ marginTop: "8px" }}>雜湊變不回密碼，只能寄重設密碼的信</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=users" />
          <button data-set="leak=yes" />
          <button data-set="hi=leak" />
          <button data-set="v=hash" />
          <button data-set="h=1" />
          <button data-set="hi=mix" />
          <button data-set="hi=h1" />
          <button data-set="h=2" />
          <button data-set="hi=h2" />
          <button data-set="h=3" />
          <button data-set="hi=h3" />
          <button data-set="h=4" />
          <button data-set="hi=h4" />
          <button data-set="hs=yes" />
          <button data-set="v=sess" />
          <button data-set="x=1" />
          <button data-set="hi=x1" />
          <button data-set="x=2" />
          <button data-set="hi=x2" />
          <button data-set="x=3" />
          <button data-set="hi=x3" />
          <button data-set="x=4" />
          <button data-set="hi=x4" />
          <button data-set="v=only" />
          <button data-set="hi=steal" />
          <button data-set="ho=yes" />
          <button data-set="hi=ho" />
          <button data-set="v=end" />
          <button data-set="hi=a" />
          <button data-set="hi=c" />
          <button data-set="v=q" />
          <button data-set="hi=qh" />
          <button data-set="a=yes" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
