// fs11-4k-books:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "月底對帳"
export { css, js }

export default function Fs114kBooks() {
  return (
    <>
      {" "}
      <div className="page" data-v="boss" data-hi="none" data-p="none" data-q="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=boss">店長</button>
          <button type="button" data-set="v=pay">撥款</button>
          <button type="button" data-set="v=inv">發票</button>
          <button type="button" data-set="v=refund">退款</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=boss">
          {" "}
          <div className="ttl">月底了，店長在看帳</div>
          {" "}
          <div className="msg me">網站說這個月賣了 48,260，可是銀行只進來 46,710。錢跑去哪了？</div>
          {" "}
          <div className="col">
            <div className="card" data-k="src">
              你的生意其實有三本帳：
              <b>訂單</b>
              、
              <b>金流撥款</b>
              、
              <b>電子發票</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pay">
          {" "}
          <div className="ttl">金流撥款（10 月底四筆）</div>
          {" "}
          <div className="h">撥款 = 訂單金額 − 手續費</div>
          <table data-k="pt">
            <tbody>
              <tr>
                <th>訂單</th>
                <th>訂單金額</th>
                <th>撥款</th>
                <th>手續費</th>
              </tr>
              <tr data-k="a">
                <td>#1186</td>
                <td>130</td>
                <td>126</td>
                <td>4</td>
              </tr>
              <tr data-k="a">
                <td>#1187</td>
                <td>240</td>
                <td>233</td>
                <td>7</td>
              </tr>
              <tr data-k="p88">
                <td>#1188</td>
                <td>160</td>
                <td>0</td>
                <td>0</td>
              </tr>
              <tr data-k="a">
                <td>#1189</td>
                <td>80</td>
                <td>78</td>
                <td>2</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div data-if="p=ref">
            <div className="ln ok" data-k="ref" style={{ marginTop: "8px" }}>#1188：客人取消、已退款，所以金流沒撥這筆。正常。</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=inv">
          {" "}
          <div className="ttl">電子發票</div>
          {" "}
          <div className="h">開出去的發票</div>
          <table data-k="it">
            <tbody>
              <tr>
                <th>訂單</th>
                <th>金額</th>
                <th>狀態</th>
              </tr>
              <tr data-k="a">
                <td>#1186</td>
                <td>130</td>
                <td>開立</td>
              </tr>
              <tr data-k="a">
                <td>#1187</td>
                <td>240</td>
                <td>開立</td>
              </tr>
              <tr data-k="i88">
                <td>#1188</td>
                <td>160</td>
                <td>開立</td>
              </tr>
              <tr data-k="a">
                <td>#1189</td>
                <td>80</td>
                <td>開立</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div data-if="q=bad">
            <div className="ln bad" data-k="bad" style={{ marginTop: "8px" }}>1 筆對不上：#1188 已退款，發票還是「開立」</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=refund">
          {" "}
          <div className="ttl">退款時，三本帳都要動</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="buyer">
              <b>客人</b>
              <span>取消 #1188</span>
            </div>
            <div className="card node" data-k="gw">
              <b>金流服務</b>
              <span>退款</span>
            </div>
            <div className="card node" data-k="inv">
              <b>發票平台</b>
              <span>作廢或折讓</span>
            </div>
            <div className="card node" data-k="you">
              <b>你的網站</b>
              <span>refunded</span>
            </div>
          </div>
          {" "}
          <div data-if="n=1|2|3|4">
            <div className="ln " data-k="n1">
              <i>客人 → 你</i>
              我要取消 #1188
            </div>
          </div>
          <div data-if="n=2|3|4">
            <div className="ln " data-k="n2">
              <i>你 → 金流</i>
              退款 NT$ 160
            </div>
          </div>
          <div data-if="n=3|4">
            <div className="ln ok" data-k="n3">
              <i>金流 → 客人</i>
              錢退回卡片（幾天到一兩週）
            </div>
          </div>
          <div data-if="n=4">
            <div className="ln " data-k="n4">
              <i>你 → 發票平台</i>
              作廢發票，或開折讓
            </div>
          </div>
          {" "}
          <div data-if="n=4">
            <div className="card" data-k="three">金流、發票、訂單狀態：漏一個，月底就對不上</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">對帳：三本一筆一筆對</div>
          {" "}
          <div className="col">
            <div className="card" data-k="ok">
              <span className="tag g">正常</span>
              {" 手續費、退款：說得出原因"}
            </div>
            <div className="card" data-k="ng">
              <span className="tag r">要處理</span>
              {" 退款沒作廢發票、找不到的付款"}
            </div>
            <div className="card" data-k="all">退款時：金流、發票、訂單狀態都改</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=boss" />
          <button data-set="hi=src" />
          <button data-set="v=pay" />
          <button data-set="hi=pt" />
          <button data-set="p=ref" />
          <button data-set="hi=p88" />
          <button data-set="v=inv" />
          <button data-set="hi=i88" />
          <button data-set="q=bad" />
          <button data-set="hi=bad" />
          <button data-set="v=refund" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=gw" />
          <button data-set="n=3" />
          <button data-set="hi=buyer" />
          <button data-set="n=4" />
          <button data-set="hi=inv" />
          <button data-set="hi=three" />
          <button data-set="v=end" />
          <button data-set="hi=ok" />
          <button data-set="hi=all" />
          <button data-set="hi=ng" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
