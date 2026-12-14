// fs27-1k-optin:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "名單與雙重確認"
export { css, js }

export default function Fs271kOptin() {
  return (
    <>
      {" "}
      <div className="page" data-v="bad" data-hi="none" data-b="0" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=bad">沒做好</button>
          <button type="button" data-set="v=step">雙重確認</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=bad">
          {" "}
          <div className="ttl">填了 Email 就直接加進名單</div>
          <div className="sub">
            {"名單 = "}
            <b>願意</b>
            收你信的人
          </div>
          <div className="col">
            <div className="card bad" data-k="m1" data-if="b=1|2|3">退信：mei@exmaple.com 不存在</div>
            <div className="card bad" data-k="m2" data-if="b=2|3">「我沒有訂閱過你們的東西，為什麼一直寄給我？」</div>
            <div className="card " data-k="m3" data-if="b=3">
              被檢舉多了，你寄的信
              <b>全部</b>
              會被當成垃圾信
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=step">
          {" "}
          <div className="ttl">訂閱的四步</div>
          <div className="grid">
            <div className="card " data-k="s1" data-if="n=1|2|3|4">
              <b>1 填表單</b>
              <div className="muted">待確認，還收不到</div>
            </div>
            <div className="card " data-k="s2" data-if="n=2|3|4">
              <b>2 確認信</b>
              <div className="muted">「是你本人嗎？」</div>
            </div>
            <div className="card " data-k="s3" data-if="n=3|4">
              <b>3 點確認連結</b>
              <div className="muted">正式加入</div>
            </div>
            <div className="card " data-k="s4" data-if="n=4">
              <b>4 退訂</b>
              <div className="muted">每封信最下面都有</div>
            </div>
          </div>
          <table>
            <tbody>
              <tr>
                <th>名單</th>
                <th>狀態</th>
                <th>收得到嗎</th>
              </tr>
              <tr data-k="r1">
                <td>mei@example.com</td>
                <td>
                  <span data-if="n=0|1|2">待確認</span>
                  <span data-if="n=3|4">已確認</span>
                </td>
                <td>確認後才會</td>
              </tr>
              <tr data-k="r2">
                <td>mei@exmaple.com</td>
                <td>待確認</td>
                <td>沒人點確認，不會</td>
              </tr>
              <tr data-k="r3">
                <td>jay@example.com</td>
                <td>已退訂</td>
                <td>退訂後馬上停止</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一份乾淨的名單</div>
          <div className="col">
            <div className="card " data-k="e1">名單：願意收信的人</div>
            <div className="card " data-k="e2">雙重確認：填表單＋點確認信</div>
            <div className="card " data-k="e3">退訂：每封都有、一鍵生效</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">市集收到 50 張寫著 Email 的名片，可以直接加進名單嗎？</div>
          <div className="col">
            <div className="card " data-k="o0">可以，他們給了我 Email</div>
            <div className="card " data-k="o1">先寄邀請，讓他們自己確認</div>
            <div className="card " data-k="o2">先加進去，有人抱怨再刪</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="b=1" />
          <button data-set="hi=m1" />
          <button data-set="b=2" />
          <button data-set="hi=m2" />
          <button data-set="b=3" />
          <button data-set="hi=m3" />
          <button data-set="v=step" />
          <button data-set="n=1" />
          <button data-set="hi=s1" />
          <button data-set="n=2" />
          <button data-set="hi=r2" />
          <button data-set="n=3" />
          <button data-set="hi=r1" />
          <button data-set="n=4" />
          <button data-set="hi=s4" />
          <button data-set="hi=r3" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
