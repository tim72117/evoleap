// fs11-1k-money:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "跟著 100 元走一趟"
export { css, js }

export default function Fs111kMoney() {
  return (
    <>
      {" "}
      <div className="page" data-v="flow" data-hi="none" data-n="0" data-f="0" data-i="0" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=flow">錢怎麼走</button>
          <button type="button" data-set="v=fee">撥款</button>
          <button type="button" data-set="v=inv">發票</button>
          <button type="button" data-set="v=fx">幣別</button>
          <button type="button" data-set="v=cmp">比一比</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">一筆 NT$ 100 的訂單</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="buyer">
              <b>客人</b>
              <span>刷信用卡</span>
            </div>
            <div className="card node" data-k="gw">
              <b>金流服務</b>
              <span>代收款項</span>
            </div>
            <div className="card node" data-k="bank">
              <b>銀行</b>
              <span>確認卡片能付</span>
            </div>
          </div>
          {" "}
          <div data-if="n=1|2|3|4">
            <div className="ln " data-k="n1">
              <i>客人 → 金流服務</i>
              付 NT$ 100
            </div>
          </div>
          <div data-if="n=2|3|4">
            <div className="ln " data-k="n2">
              <i>金流服務 → 銀行</i>
              這張卡可以付嗎？
            </div>
          </div>
          <div data-if="n=3|4">
            <div className="ln ok" data-k="n3">
              <i>銀行 → 金流服務</i>
              核准
            </div>
          </div>
          <div data-if="n=4">
            <div className="ln ok" data-k="n4">
              <i>金流服務 → 客人</i>
              付款成功
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fee">
          {" "}
          <div className="ttl">錢什麼時候到你手上？</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="gw">
              <b>金流服務</b>
              <span>收了 NT$ 100</span>
            </div>
            <div className="card node" data-k="you">
              <b>你的銀行帳戶</b>
              <span>幾天後收到</span>
            </div>
          </div>
          {" "}
          <div data-if="f=1|2">
            <div className="ln " data-k="f1">
              <i>扣手續費</i>
              信用卡常見 2–3%（例：2.8%）
            </div>
          </div>
          <div data-if="f=2">
            <div className="ln ok" data-k="f2">
              <i>幾天後撥款</i>
              撥到你的帳戶 NT$ 97.2
            </div>
          </div>
          {" "}
          <div data-if="f=2">
            <div className="card big" data-k="diff">收到的是扣完手續費的錢，而且晚幾天</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=inv">
          {" "}
          <div className="ttl">發票要另外處理</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="you">
              <b>你的網站</b>
              <span>收到訂單</span>
            </div>
            <div className="card node" data-k="inv">
              <b>發票</b>
              <span>台灣要開電子發票</span>
            </div>
            <div className="card node" data-k="buyer">
              <b>客人</b>
              <span>收信箱</span>
            </div>
          </div>
          {" "}
          <div data-if="i=1|2">
            <div className="ln " data-k="i1">
              <i>你 → 發票平台</i>
              開立 NT$ 100 發票
            </div>
          </div>
          <div data-if="i=2">
            <div className="ln ok" data-k="i2">
              <i>發票平台 → 客人</i>
              發票寄到信箱
            </div>
          </div>
          {" "}
          <div className="card" data-k="rule">
            {"發票金額是客人付的 "}
            <b>100 元</b>
            ，不是撥款的 97.2 元。要不要開、怎麼開，看你的身分和營業登記。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fx">
          {" "}
          <div className="ttl">如果客人在海外、付美金？</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="buyer">
              <b>海外的客人</b>
              <span>刷美金</span>
            </div>
            <div className="card node" data-k="gw">
              <b>金流服務</b>
              <span>換匯</span>
            </div>
            <div className="card node" data-k="you">
              <b>你的帳戶</b>
              <span>收台幣</span>
            </div>
          </div>
          {" "}
          <div data-if="x=1|2">
            <div className="ln " data-k="x1">
              <i>客人 → 金流服務</i>
              付 US$ 3.2
            </div>
          </div>
          <div data-if="x=2">
            <div className="ln " data-k="x2">
              <i>金流服務</i>
              換匯＋跨國手續費
            </div>
          </div>
          {" "}
          <div className="card" data-k="ask">
            有的服務還不支援台幣撥款。
            <b>客人在哪、收什麼幣</b>
            ，是第一個問題。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cmp">
          {" "}
          <table>
            <tbody>
              <tr>
                <th />
                <th>
                  台灣金流
                  <div className="muted">例：綠界、藍新</div>
                </th>
                <th>
                  海外金流
                  <div className="muted">例：Stripe、Paddle</div>
                </th>
              </tr>
              <tr data-k="r1">
                <th>收什麼錢</th>
                <td>台幣；信用卡、ATM、超商代碼</td>
                <td>多種外幣；信用卡、Apple Pay</td>
              </tr>
              <tr data-k="r2">
                <th>手續費</th>
                <td>每筆約 2–3%</td>
                <td>約 3–5%，再加跨國、換匯</td>
              </tr>
              <tr data-k="r3">
                <th>撥款</th>
                <td>幾天到兩週</td>
                <td>一到兩週，可能換匯</td>
              </tr>
              <tr data-k="r4">
                <th>發票</th>
                <td>自己開台灣電子發票</td>
                <td>代收代付型幫你處理各國稅</td>
              </tr>
              <tr data-k="r5">
                <th>開通要準備</th>
                <td>身分或公司文件、銀行帳戶</td>
                <td>身分驗證、銀行帳戶、網站與商品說明</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="muted">費率是大概的樣子，以各家官網與你的方案為準。代收代付：金流商當名義上的賣方。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">選金流先問三件事</div>
          {" "}
          <div className="col">
            <div className="card" data-k="q1">客人在哪裡？</div>
            <div className="card" data-k="q2">收什麼幣別？</div>
            <div className="card" data-k="q3">發票誰開？</div>
          </div>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>卡號交給金流服務；收到的是扣完手續費、晚幾天撥的錢。</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=flow" />
          <button data-set="n=1" />
          <button data-set="hi=gw" />
          <button data-set="n=2" />
          <button data-set="hi=bank" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=buyer" />
          <button data-set="v=fee" />
          <button data-set="f=1" />
          <button data-set="f=2" />
          <button data-set="hi=you" />
          <button data-set="hi=diff" />
          <button data-set="v=inv" />
          <button data-set="i=1" />
          <button data-set="hi=inv" />
          <button data-set="i=2" />
          <button data-set="hi=rule" />
          <button data-set="v=fx" />
          <button data-set="x=1" />
          <button data-set="x=2" />
          <button data-set="hi=ask" />
          <button data-set="v=cmp" />
          <button data-set="hi=r1" />
          <button data-set="hi=r2" />
          <button data-set="hi=r4" />
          <button data-set="hi=r5" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
