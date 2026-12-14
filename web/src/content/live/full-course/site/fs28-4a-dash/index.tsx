// fs28-4a-dash:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "金流後台"
export { css, js }

export default function Fs284aDash() {
  return (
    <>
      {" "}
      <div className="page" data-v="wh" data-hi="none" data-env="test" data-f="0" data-u="0" data-t="0" data-r="0">
        {" "}
        <nav>
          <button type="button" data-set="v=wh">Webhook</button>
          <button type="button" data-set="v=doc">步驟文件</button>
        </nav>
        {" "}
        <section data-if="v=wh">
          {" "}
          <div className="ttl">開發者 › Webhook</div>
          <div className="row">
            <span className="tag y" data-if="env=test">測試模式</span>
            <span className="tag g" data-k="mode" data-if="env=live">正式模式</span>
            <button className="chip" data-set="env=test">測試</button>
            <button className="chip" data-set="env=live">正式</button>
          </div>
          <div className="card " data-k="list">
            <b>端點</b>
            {"　"}
            <span className="url">
              <span data-if="u=1">/api/webhook/pay</span>
              <span data-if="u=2">/api/webhooks/pay</span>
              <span data-if="u=0">還沒有端點</span>
            </span>
            <span data-if="u=1|2">{"　payment.succeeded"}</span>
          </div>
          <div data-if="f=1" style={{ marginTop: "8px" }}>
            <label className="f">
              端點網址
              <input id="url" />
            </label>
            <div className="row">
              <label className="f">
                事件
                <select id="ev">
                  <option value="">選擇事件</option>
                  <option>payment.succeeded</option>
                </select>
              </label>
              <button className="btn" data-set="f=0 u=1" data-if="t=0">儲存</button>
              <button className="btn" data-set="f=0 u=2" data-if="t=1">儲存</button>
            </div>
          </div>
          <div className="row" style={{ marginTop: "8px" }} data-if="f=0">
            <button className="chip" data-set="f=1">＋ 新增端點</button>
            <button className="chip" data-set="r=404" data-if="u=1">傳送測試事件</button>
            <button className="chip" data-set="r=200" data-if="u=2">傳送測試事件</button>
          </div>
          <div className="card " data-k="sec" data-if="f=0 u=1|2">
            {"簽章密鑰 whsec_••••••••　"}
            <span className="muted">自己貼進 .env，不要貼到對話</span>
          </div>
          <div className="card bad" data-k="tres" data-if="r=404">404：找不到這個網址</div>
          <div className="card good" data-k="tres" data-if="r=200">200 OK：網站收到了</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=doc">
          {" "}
          <div className="sub url">docs/steps-payment-webhook.md</div>
          <div className="col">
            <div className="card " data-k="d1">1–5 步，每步應該看到的畫面</div>
            <div className="card " data-k="d2">常見錯誤：還在測試模式、網址少了 s</div>
            <div className="card " data-k="d3">驗證：測試事件回 200，並查網站記錄</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=wh" />
          <button data-set="hi=list" />
          <button data-set="env=live" />
          <button data-set="hi=mode" />
          <button data-set="f=1" />
          <button data-set="f=0 u=1" />
          <button data-set="hi=sec" />
          <button data-set="r=404" />
          <button data-set="hi=tres" />
          <button data-set="t=1" />
          <button data-set="r=0" />
          <button data-set="f=0 u=2" />
          <button data-set="r=200" />
          <button data-set="v=doc" />
          <button data-set="hi=d2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
