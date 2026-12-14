// fs23-3k-admin:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "只有你看得到的後台"
export { css, js }

export default function Fs233kAdmin() {
  return (
    <>
      {" "}
      <div className="page" data-v="gate" data-hi="none" data-w="none">
        {" "}
        <nav>
          <button type="button" data-set="v=gate">誰進得來</button>
          <button type="button" data-set="v=hide">藏按鈕</button>
          <button type="button" data-set="v=rpt">報表</button>
          <button type="button" data-set="v=act">要處理的事</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=gate">
          {" "}
          <div className="sub">
            {"有人打開 "}
            <span className="mono">/admin</span>
          </div>
          <div className="chips">
            <button className="chip" data-set="w=guest">沒登入的人</button>
            <button className="chip" data-set="w=member">一般會員</button>
            <button className="chip" data-set="w=boss">老闆（管理員）</button>
          </div>
          <div className="card" data-k="check">
            <b>伺服器檢查</b>
            <br />
            登入了嗎？是管理員嗎？
          </div>
          {" "}
          <div className="card mt" data-if="w=guest">
            <span className="tag y">沒登入</span>
            {" 請先登入"}
          </div>
          {" "}
          <div className="card mt" data-if="w=member">
            <span className="tag r">403</span>
            {" 沒有權限"}
          </div>
          {" "}
          <div className="card mt" data-if="w=boss" data-k="role">
            <span className="tag g">管理員 ✓</span>
            {" 看得到後台報表"}
            <br />
            <span className="muted">帳號上「是不是管理員」的標記，叫角色</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hide">
          {" "}
          <div className="ttl">只把按鈕藏起來，擋不住人</div>
          {" "}
          <div className="col">
            <div className="card">網頁上不顯示「後台」按鈕</div>
            {" "}
            <div className="card" data-k="url">
              {"直接打網址 "}
              <span className="mono">/admin</span>
              {" → 進得去"}
            </div>
            {" "}
            <div className="card" data-k="api">
              {"直接呼叫資料網址 "}
              <span className="mono">/api/admin/metrics</span>
              {" → 拿得到訂單"}
            </div>
            {" "}
            <div className="card" data-k="door">
              <b>真正的門裝在伺服器</b>
              ：每一次拿資料，都檢查是不是管理員
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rpt">
          {" "}
          <div className="sub">最近 7 天 · 和前 7 天比</div>
          {" "}
          <div className="g2" data-k="kpis">
            <div className="card">
              營收
              <br />
              <b>NT$148,320</b>
              {" "}
              <span className="tag g">▲9%</span>
            </div>
            <div className="card">
              訂單
              <br />
              <b>256</b>
              {" "}
              <span className="tag g">▲21</span>
            </div>
            {" "}
            <div className="card">
              客單價
              <br />
              <b>NT$579</b>
              {" "}
              <span className="tag r">▼2%</span>
            </div>
            <div className="card">
              轉換率
              <br />
              <b>5.4%</b>
              {" "}
              <span className="tag g">▲0.6</span>
            </div>
          </div>
          {" "}
          <div className="card mt" data-k="trend">
            每日訂單
            <div className="bars">
              <i style={{ height: "45%" }} />
              <i style={{ height: "50%" }} />
              <i style={{ height: "55%" }} />
              <i style={{ height: "48%" }} />
              <i style={{ height: "70%" }} />
              <i style={{ height: "100%" }} />
              <i style={{ height: "80%" }} />
            </div>
            <span className="muted">週六 52 最多</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=act">
          {" "}
          <div className="card" data-k="funnel">
            {"漏斗：進站 4,740 → 看商品 2,890 → "}
            <span className="tag r">加入購物車 806</span>
            {" → 完成訂單 256"}
          </div>
          {" "}
          <div className="card mt">熱賣：草莓蛋糕 68、可頌 51、巴斯克 37</div>
          {" "}
          <div className="card mt" data-k="todo">
            <b>需要處理</b>
            <br />
            3 筆訂單付款後超過 2 天未出貨
            <br />
            巴斯克乳酪剩 4 個
          </div>
          {" "}
          <div className="card mt" data-k="pii">報表看總數，不列客人電話地址；要看單筆訂單時再點進去</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">門裝在伺服器，數字要能行動</div>
          {" "}
          <div className="col">
            <div className="card">每次拿資料都檢查角色</div>
            <div className="card">少數重要數字 + 比較 + 待處理</div>
            {" "}
            <div className="card" data-k="secret">把網址改得很難猜，不等於鎖起來</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="w=guest" />
          <button data-set="w=member" />
          <button data-set="w=boss" />
          <button data-set="hi=role" />
          <button data-set="hi=check" />
          <button data-set="v=hide" />
          <button data-set="hi=url" />
          <button data-set="hi=api" />
          <button data-set="hi=door" />
          <button data-set="v=rpt" />
          <button data-set="hi=kpis" />
          <button data-set="hi=trend" />
          <button data-set="v=act" />
          <button data-set="hi=funnel" />
          <button data-set="hi=todo" />
          <button data-set="hi=pii" />
          <button data-set="v=end" />
          <button data-set="hi=secret" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
