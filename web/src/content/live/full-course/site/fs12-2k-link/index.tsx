// fs12-2k-link:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一次性連結"
export { css, js }

export default function Fs122kLink() {
  return (
    <>
      {" "}
      <div className="page" data-v="old" data-hi="none" data-n="0" data-p="none" data-u="none">
        {" "}
        <nav>
          <button type="button" data-set="v=old">舊信</button>
          <button type="button" data-set="v=parts">拆開連結</button>
          <button type="button" data-set="v=use">用一次</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=old">
          {" "}
          <div className="ttl">三個月前的重設密碼信</div>
          {" "}
          <div className="msg me">翻到一封三個月前的「重設密碼」信……點下去居然還能用？</div>
          {" "}
          <div data-if="n=1|2">
            <div className="msg me">那拿到這封信的人，不就能改掉你的密碼了？</div>
          </div>
          {" "}
          <div data-if="n=2">
            <div className="card big" data-k="key">連結就是一把鑰匙：誰拿到，誰就能進門</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=parts">
          {" "}
          <div className="ttl">重設密碼信裡的連結</div>
          {" "}
          <div className="code" data-k="url">
            {"https://shop.example/reset\n?token="}
            <span className="tk">k7Q2x9mLw4Pz</span>
          </div>
          {" "}
          <div data-if="p=token">
            <div className="card" data-k="token" style={{ margin: "8px 0" }}>token＝通行碼：每次重新產生、長到猜不到，只出現在寄給你的這封信裡</div>
          </div>
          {" "}
          <div data-if="p=token">
            <table data-k="db">
              <tbody>
                <tr>
                  <th>通行碼</th>
                  <th>用途</th>
                  <th>期限</th>
                  <th>用過了嗎</th>
                </tr>
                <tr>
                  <td className="mono">k7Q2…4Pz</td>
                  <td>重設密碼</td>
                  <td>15:30 前</td>
                  <td>還沒</td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=use">
          {" "}
          <div className="ttl">點下連結會怎樣？</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="u=first">第一次點</button>
            <button className="chip" data-set="u=again">再點一次</button>
            <button className="chip" data-set="u=late">30 分鐘後</button>
          </div>
          {" "}
          <div data-if="u=first">
            <div className="ln ok" data-k="ok">通行碼正確、沒過期、沒用過 → 可以設定新密碼</div>
            <table data-k="db">
              <tbody>
                <tr>
                  <th>通行碼</th>
                  <th>用途</th>
                  <th>期限</th>
                  <th>用過了嗎</th>
                </tr>
                <tr>
                  <td className="mono">k7Q2…4Pz</td>
                  <td>重設密碼</td>
                  <td>15:30 前</td>
                  <td>
                    <b>用過了</b>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
          <div data-if="u=again">
            <div className="ln bad" data-k="result">✗ 這個連結已經用過了，請重新申請</div>
          </div>
          {" "}
          <div data-if="u=late">
            <div className="ln bad" data-k="clock">15:00 寄出、15:31 點：已超過 30 分鐘，連結已過期</div>
            <div className="muted">重設密碼常見 15–60 分鐘，註冊確認可以長一點（例如一天）</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">好的一次性連結</div>
          {" "}
          <div className="col">
            <div className="card" data-k="c1">① 猜不到</div>
            <div className="card" data-k="c2">② 用一次就作廢</div>
            <div className="card" data-k="c3">③ 時間到就失效</div>
            <div className="card" data-k="c4">另外：重設成功後，其他裝置也登出</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=old" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=key" />
          <button data-set="v=parts" />
          <button data-set="hi=url" />
          <button data-set="p=token" />
          <button data-set="hi=token" />
          <button data-set="hi=db" />
          <button data-set="v=use" />
          <button data-set="u=first" />
          <button data-set="hi=ok" />
          <button data-set="u=again" />
          <button data-set="hi=result" />
          <button data-set="u=late" />
          <button data-set="hi=clock" />
          <button data-set="v=end" />
          <button data-set="hi=c2" />
          <button data-set="hi=c4" />
          <button data-set="hi=c3" />
          <button data-set="hi=c1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
