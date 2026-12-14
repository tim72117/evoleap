// fs27-4a-ads:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "廣告管理"
export { css, js }

export default function Fs274aAds() {
  return (
    <>
      {" "}
      <div className="page" data-v="set" data-hi="none" data-p="0" data-s="0">
        {" "}
        <nav>
          <button type="button" data-set="v=set">建立廣告</button>
          <button type="button" data-set="v=pay">付款送出</button>
          <button type="button" data-set="v=rep">成效報表</button>
        </nav>
        {" "}
        <section data-if="v=set">
          {" "}
          <div className="ttl">建立廣告</div>
          <div className="row">
            <label className="f">
              地區
              <input id="geo" />
            </label>
            <label className="f">
              年齡
              <input id="age" />
            </label>
          </div>
          <label className="f">
            興趣
            <input id="interest" />
          </label>
          <div className="row">
            <label className="f">
              每日預算 NT$
              <input id="budget" />
            </label>
            <label className="f">
              期間
              <input id="days" />
            </label>
          </div>
          <div className="row">
            <label className="f">
              標題
              <input id="headline" />
            </label>
            <label className="f">
              轉換追蹤
              <select id="conv">
                <option value="">未設定</option>
                <option value="reserve">預約完成</option>
              </select>
            </label>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=pay">
          {" "}
          <div className="ttl">付款與送出：你自己來</div>
          <div className="col">
            <div className="card " data-k="pay">
              付款方式：
              <b data-if="p=0">尚未設定</b>
              <b data-if="p=1">你已新增</b>
              <div className="muted">付款資料只在這個頁面自己輸入</div>
              <button className="btn" data-set="p=1">新增付款方式</button>
            </div>
            <div className="card " data-k="chk">送出前最後看一次：台中市 · 每日 NT$500 · 3 天</div>
            <div className="card " data-k="send">
              <button className="btn o" data-set="s=1">送出廣告</button>
              {" "}
              <span className="tag y" data-if="s=1">審核中</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rep">
          {" "}
          <div className="ttl">三天後的成效</div>
          <table>
            <tbody>
              <tr>
                <th>廣告</th>
                <th>點擊率</th>
                <th>花費</th>
                <th>預約</th>
                <th>每筆預約</th>
              </tr>
              <tr data-k="a">
                <td>A 栗子季開賣</td>
                <td>1.0%</td>
                <td>750</td>
                <td>1</td>
                <td>NT$750</td>
              </tr>
              <tr data-k="b">
                <td>B 撕開聽得到聲音</td>
                <td>2.3%</td>
                <td>750</td>
                <td>5</td>
                <td>NT$150</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=set" />
          <button data-set="v=pay" />
          <button data-set="hi=pay" />
          <button data-set="p=1" />
          <button data-set="hi=chk" />
          <button data-set="s=1" />
          <button data-set="v=rep" />
          <button data-set="hi=b" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
