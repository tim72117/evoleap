// sw113-merge:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "清單和筆記對一對"
export { css, js }

export default function Sw113Merge() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">清單和筆記，對一對</div>
          {" "}
          <div className="legend">
            <span className="tag g">＋ 新增</span>
            <span className="tag r">≠ 不一致</span>
            <span className="tag y">更具體</span>
            <span className="tag">？ 還沒決定</span>
          </div>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="markNew">標出新增</button>
            {" "}
            <button className="btn" id="markDiff">標出不一致</button>
            {" "}
            <button className="btn" id="merge">合併成第 2 版</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="row cmp">
          {" "}
          <div className="card grow list">
            {" "}
            <div className="lbl">
              <span className="tag b">需求清單第 1 版 · 來自老闆訊息</span>
            </div>
            {" "}
            <div className="li" id="l1" data-k="diff">
              生日蛋糕每天上限
              <b>大概 8 個</b>
            </div>
            {" "}
            <div className="li" id="l2" data-k="more">取貨時段：上午、下午、傍晚</div>
            {" "}
            <div className="li" id="l3" data-k="same">確認通知＋取貨前一天提醒</div>
            {" "}
            <div className="li" id="l4" data-k="same">後台要很簡單</div>
            {" "}
            <div className="li" id="l5" data-k="same">店家看到所有訂單</div>
            {" "}
            <div className="li tbd" id="l6" data-k="same">待確認：客人能取消訂單（推測）</div>
            {" "}
          </div>
          {" "}
          <div className="card grow notes">
            {" "}
            <div className="lbl">
              <span className="tag">會議筆記 11/6 · 老闆A、店員B、工程師C</span>
            </div>
            {" "}
            <div className="nl" id="m1" data-k="new">
              蛋糕提前 2 天訂，麵包前一天
              <span className="why" />
            </div>
            {" "}
            <div className="nl" id="m2" data-k="new">
              後台用平板看今天的取貨清單，可列印
              <span className="why" />
            </div>
            {" "}
            <div className="nl" id="m3" data-k="more">
              時段：上午 10–12、下午 2–5、傍晚 5–8，週日傍晚不營業
              <span className="why" />
            </div>
            {" "}
            <div className="nl" id="m4" data-k="diff">
              生日蛋糕：
              <b>平日 8 個、週末 12 個</b>
              <span className="why" />
            </div>
            {" "}
            <div className="nl" id="m5" data-k="new">
              可以取消，但要在取貨前一天中午前
              <span className="why" />
            </div>
            {" "}
            <div className="nl" id="m6" data-k="open">
              通知用簡訊還是 LINE？還沒決定
              <span className="why" />
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="card v2">
          {" "}
          <div className="lbl">
            <span className="tag g">需求清單第 2 版</span>
            {" "}
            <span className="muted">每一條都標出來源</span>
          </div>
          {" "}
          <div className="v2g">
            {" "}
            <div className="vi">
              <span className="tag b">訊息</span>
              客人看到本週品項，選數量、日期、時段
            </div>
            {" "}
            <div className="vi">
              <span className="tag b">訊息</span>
              店家看到所有訂單
            </div>
            {" "}
            <div className="vi">
              <span className="tag">筆記</span>
              蛋糕提前 2 天訂，麵包前一天
            </div>
            {" "}
            <div className="vi">
              <span className="tag">筆記</span>
              店員用平板看今天的取貨清單，可列印
            </div>
            {" "}
            <div className="vi">
              <span className="tag">筆記</span>
              時段 10–12、2–5、5–8，週日傍晚不營業
            </div>
            {" "}
            <div className="vi hot">
              <span className="tag">筆記</span>
              {"生日蛋糕平日 8 個、週末 12 個 "}
              <span className="tag r">待老闆確認</span>
            </div>
            {" "}
            <div className="vi">
              <span className="tag">筆記</span>
              取貨前一天中午前可以取消
            </div>
            {" "}
            <div className="vi">
              <span className="tag b">訊息</span>
              確認通知＋取貨前一天提醒
            </div>
            {" "}
            <div className="vi">
              <span className="tag b">訊息</span>
              後台要很簡單
            </div>
            {" "}
            <div className="vi open">
              <span className="tag">筆記</span>
              {"通知用簡訊還是 LINE "}
              <span className="tag y">待確認</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="muted foot">有了更好：線上付款、會員集點（和第 1 版一樣）</div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
