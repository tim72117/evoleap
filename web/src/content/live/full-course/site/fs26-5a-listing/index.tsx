// fs26-5a-listing:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "商家資訊平台"
export { css, js }

export default function Fs265aListing() {
  return (
    <>
      {" "}
      <div className="page" data-v="form" data-hi="none" data-r="no" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=form">新增商家</button>
          <button type="button" data-set="v=card">驗證</button>
        </nav>
        {" "}
        <section data-if="v=form">
          {" "}
          <div className="ttl">新增商家</div>
          <div className="row">
            <label className="f">
              商家名稱
              <input id="name" />
            </label>
            <label className="f">
              類別
              <select id="cat">
                <option value="">請選擇</option>
                <option>麵包店</option>
                <option>咖啡廳</option>
              </select>
            </label>
          </div>
          <label className="f">
            簡介（不可包含網址與電話）
            <textarea id="desc" />
          </label>
          <div className="row">
            <button className="btn o" data-set="r=err" data-if="t=0">送出</button>
            <button className="btn o" data-set="r=ok" data-if="t=1">送出</button>
          </div>
          <div className="card bad" data-k="err" data-if="r=err">簡介不可包含網址或電話號碼，請移除後再送出。</div>
          <div className="card good" data-k="ok" data-if="r=ok">已送出。5 個工作天內寄一張附驗證碼的明信片到店家地址。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=card">
          {" "}
          <div className="ttl">這一步由你本人</div>
          <div className="col">
            <div className="card " data-k="c1">明信片寄到店家地址</div>
            <div className="card " data-k="c2">
              收到後，
              <b>自己輸入</b>
              驗證碼
            </div>
            <div className="card " data-k="c3">證明你真的是這家店的主人</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=form" />
          <button data-set="r=err" />
          <button data-set="hi=err" />
          <button data-set="t=1" />
          <button data-set="r=no" />
          <button data-set="r=ok" />
          <button data-set="hi=ok" />
          <button data-set="v=card" />
          <button data-set="hi=c2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
