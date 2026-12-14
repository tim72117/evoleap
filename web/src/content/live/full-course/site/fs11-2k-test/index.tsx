// fs11-2k-test:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "測試模式與測試卡號"
export { css, js }

export default function Fs112kTest() {
  return (
    <>
      {" "}
      <div className="page" data-v="dash" data-hi="none" data-m="test" data-c="none" data-r="no">
        {" "}
        <nav>
          <button type="button" data-set="v=dash">金流後台</button>
          <button type="button" data-set="v=shop">結帳</button>
          <button type="button" data-set="v=log">付款紀錄</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=dash">
          {" "}
          <div className="ttl">金流後台 · 小森烘焙</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="m=test">測試模式</button>
            <button className="chip" data-set="m=live">正式模式</button>
          </div>
          {" "}
          <div data-if="m=test">
            <div className="card band">你正在看測試資料。這裡的付款都不是真的錢。</div>
            <div className="card" data-k="keys" style={{ marginTop: "8px" }}>
              <div>
                公開金鑰（放在網頁）
                <div className="mono">pk_test_51Nx…a8Qd</div>
              </div>
              <div>
                密鑰（只放伺服器）
                <div className="mono">sk_test_••••••7Rk2</div>
              </div>
            </div>
          </div>
          {" "}
          <div data-if="m=live">
            <div className="card live" data-k="live">
              {"正式模式：這裡的付款都是真的錢。金鑰開頭是 "}
              <b>live</b>
              ，要等商家審核通過才會出現。
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=shop">
          {" "}
          <div className="card band">測試模式：不會真的扣款，只能用測試卡號</div>
          {" "}
          <div className="ttl">
            {"結帳　"}
            <span className="muted">可頌 × 1　NT$ 65</span>
          </div>
          {" "}
          <div className="card" data-k="form">
            {" "}
            <div className="chips" style={{ marginBottom: "6px" }}>
              <button className="chip" data-set="c=decline">填入 …0002</button>
              <button className="chip" data-set="c=ok">填入 …4242</button>
            </div>
            {" "}
            <div className="field">
              {"卡號　"}
              <span className="mono">
                <div data-if="c=none">____ ____ ____ ____</div>
                <div data-if="c=decline">4000 0000 0000 0002</div>
                <div data-if="c=ok">4242 4242 4242 4242</div>
              </span>
            </div>
            {" "}
            <div className="field">
              {"到期日 "}
              <span className="mono">12 / 30</span>
              {"　安全碼 "}
              <span className="mono">123</span>
            </div>
            {" "}
            <button className="chip" data-set="r=done">付款 NT$ 65</button>
            {" "}
          </div>
          {" "}
          <div data-if="r=done">
            <div data-if="c=decline">
              <div className="ln bad" data-k="msg" style={{ marginTop: "8px" }}>付款沒有成功：銀行拒絕了這張卡，請換一張卡再試。</div>
            </div>
            <div data-if="c=ok">
              <div className="ln ok" data-k="done" style={{ marginTop: "8px" }}>
                ✓ 付款成功（測試）　訂單 #1042 狀態：
                <b>paid</b>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=log">
          {" "}
          <div className="ttl">最近的付款（測試模式）</div>
          {" "}
          <table data-k="table">
            <tbody>
              <tr>
                <th>時間</th>
                <th>金額</th>
                <th>狀態</th>
                <th>卡號末四碼</th>
              </tr>
              <tr data-k="p2">
                <td>14:02</td>
                <td>NT$ 65</td>
                <td>
                  <span className="tag g">成功</span>
                </td>
                <td>4242</td>
              </tr>
              <tr data-k="p1">
                <td>14:01</td>
                <td>NT$ 65</td>
                <td>
                  <span className="tag r">被拒絕</span>
                </td>
                <td>0002</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="muted" style={{ marginTop: "8px" }}>測試資料只在測試模式看得到，不會跟真的帳混在一起。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先彩排，再上台</div>
          {" "}
          <div className="col">
            <div className="card" data-k="t">
              <span className="tag y">測試模式</span>
              {" 假錢、測試卡號、"}
              <b>test</b>
              {" 金鑰"}
            </div>
            <div className="card" data-k="l">
              <span className="tag r">正式模式</span>
              {" 真錢、"}
              <b>live</b>
              {" 金鑰"}
            </div>
            <div className="card" data-k="both">成功和失敗都要試過；兩種模式的資料完全分開</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=dash" />
          <button data-set="hi=keys" />
          <button data-set="m=live" />
          <button data-set="hi=live" />
          <button data-set="m=test" />
          <button data-set="v=shop" />
          <button data-set="c=decline" />
          <button data-set="hi=form" />
          <button data-set="r=done" />
          <button data-set="hi=msg" />
          <button data-set="r=no" />
          <button data-set="c=ok" />
          <button data-set="hi=done" />
          <button data-set="v=log" />
          <button data-set="hi=table" />
          <button data-set="v=end" />
          <button data-set="hi=both" />
          <button data-set="hi=l" />
          <button data-set="hi=t" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
