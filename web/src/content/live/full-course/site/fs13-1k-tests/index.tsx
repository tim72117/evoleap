// fs13-1k-tests:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩種測試"
export { css, js }

export default function Fs131kTests() {
  return (
    <>
      {" "}
      <div className="page" data-v="call" data-hi="none" data-n="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=call">一通電話</button>
          <button type="button" data-set="v=break">改 A 壞 B</button>
          <button type="button" data-set="v=unit">單元測試</button>
          <button type="button" data-set="v=e2e">端對端</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=call">
          {" "}
          <div className="ttl">星期五晚上上線的會員九折</div>
          {" "}
          <div className="msg">你：折扣測過是對的，上線了。</div>
          {" "}
          <div data-if="n=1|2">
            <div className="msg me">客人打電話來，說結帳按鈕按不下去！今天一張訂單都沒有！</div>
          </div>
          {" "}
          <div data-if="n=2">
            <div className="msg me">你不是只改了折扣嗎？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=break">
          {" "}
          <div className="ttl">計算折扣，兩個地方都要用</div>
          {" "}
          <div className="card" data-k="fn" style={{ textAlign: "center" }}>
            <b>計算折扣</b>
            <div className="muted">AI 順手改了回傳的格式</div>
          </div>
          {" "}
          <div className="muted" style={{ textAlign: "center" }}>↓ 被使用 ↓</div>
          {" "}
          <div className="row">
            <div className="card node" data-k="cart">
              <b>購物車</b>
              <span>還看得懂</span>
            </div>
            <div className="card node" data-k="pay">
              <b>結帳</b>
              <span>看不懂了</span>
            </div>
          </div>
          {" "}
          <div className="ln bad" data-k="ab">改 A，壞了 B</div>
          {" "}
          <div data-if="t=1">
            <div className="card big" data-k="what">測試＝寫好的檢查步驟，一個指令全部重跑</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=unit">
          {" "}
          <div className="ttl">單元測試：一個零件一個零件</div>
          {" "}
          <div className="col">
            <div className="card" data-k="d1">
              {"計算折扣 "}
              <span className="mono">discount(1000, 'VIP') → 900</span>
            </div>
            <div className="card" data-k="d2">
              {"計算運費 "}
              <span className="mono">shipping(900) → 0</span>
            </div>
            <div className="card" data-k="d3">
              {"檢查 email "}
              <span className="mono">isEmail('a@b.tw') → true</span>
            </div>
          </div>
          {" "}
          <div className="card" data-k="unit" style={{ marginTop: "8px" }}>
            多、快、出錯直接指出是哪個零件
            <div className="muted">像工廠檢查每顆螺絲、每片煞車皮</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=e2e">
          {" "}
          <div className="ttl">端對端測試：像客人走完整條路</div>
          {" "}
          <div className="chips">
            <span className="chip">首頁</span>
            <span className="chip">商品</span>
            <span className="chip">購物車</span>
          </div>
          {" "}
          <div className="ln ok">✓ 首頁 → 商品 → 購物車</div>
          <div className="ln bad" data-k="fail">✗ 結帳：按鈕按不下去</div>
          {" "}
          <div className="card" data-k="e2e">
            像把整台車開上路試駕
            <div className="muted">比較慢，但抓得到「零件都好，接起來卻壞了」</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">兩種都要</div>
          {" "}
          <div className="col">
            <div className="card" data-k="u">
              <b>單元測試</b>
              ：寫多一點，快又精準
            </div>
            <div className="card" data-k="e">
              <b>端對端測試</b>
              ：只寫最重要的路，例如註冊、結帳
            </div>
            <div className="card" data-k="must">改 A 可能壞 B：先列出「絕不能壞」的事</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=call" />
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="v=break" />
          <button data-set="hi=fn" />
          <button data-set="hi=pay" />
          <button data-set="hi=ab" />
          <button data-set="t=1" />
          <button data-set="hi=what" />
          <button data-set="v=unit" />
          <button data-set="hi=d1" />
          <button data-set="hi=unit" />
          <button data-set="v=e2e" />
          <button data-set="hi=fail" />
          <button data-set="hi=e2e" />
          <button data-set="v=end" />
          <button data-set="hi=e" />
          <button data-set="hi=must" />
          <button data-set="hi=u" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
