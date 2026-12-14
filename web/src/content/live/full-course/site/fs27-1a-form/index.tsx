// fs27-1a-form:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森烘焙訂閱"
export { css, js }

export default function Fs271aForm() {
  return (
    <>
      {" "}
      <div className="page" data-v="form" data-hi="none" data-m="0" data-c="0">
        {" "}
        <nav>
          <button type="button" data-set="v=form">訂閱表單</button>
          <button type="button" data-set="v=mail">信箱</button>
          <button type="button" data-set="v=key">金鑰</button>
        </nav>
        {" "}
        <section data-if="v=form">
          {" "}
          <div className="ttl">小森烘焙</div>
          <div className="sub">每週一封，新品與預約名額搶先知道</div>
          <div className="row">
            <label className="f">
              Email
              <input id="email" />
            </label>
            <button className="btn o" data-set="m=1">訂閱</button>
          </div>
          <div className="card good" data-k="msg" data-if="m=1">快好了！請到信箱收信，點確認連結才算訂閱成功。</div>
          <div className="muted">每封信最下面都能一鍵退訂。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mail">
          {" "}
          <div className="ttl">你的信箱</div>
          <div className="col">
            <div className="card " data-k="c1">
              <b>請確認訂閱</b>
              <div className="muted">小森烘焙</div>
              <button className="btn" data-set="c=1">確認訂閱</button>
              {" "}
              <span className="tag g" data-if="c=1">已確認</span>
            </div>
            <div className="card " data-k="c2">
              電子報最下面：
              <u>一鍵退訂</u>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=key">
          {" "}
          <div className="ttl">你先準備好</div>
          <div className="col">
            <div className="card " data-k="k1">自己註冊電子報服務，在後台建立 API 金鑰</div>
            <div className="card " data-k="k2">
              <div className="code">
                .env
                <br />
                MAILBOX_KEY=••••••••••••
              </div>
            </div>
            <div className="card bad" data-k="k3">金鑰像密碼：不要貼到對話裡</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=key" />
          <button data-set="hi=k2" />
          <button data-set="v=form" />
          <button data-set="m=1" />
          <button data-set="hi=msg" />
          <button data-set="v=mail" />
          <button data-set="c=1" />
          <button data-set="hi=c2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
