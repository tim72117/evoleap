// fs19-3k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "資料庫交給雲端保管"
export { css, js }

export default function Fs193kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="pain" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=pain">自己顧</button>
          <button type="button" data-set="v=host">託管</button>
          <button type="button" data-set="v=conn">連線</button>
          <button type="button" data-set="v=bak">備份</button>
          <button type="button" data-set="v=on">一直開著</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=pain">
          {" "}
          <div className="ttl">訂單放在自己電腦</div>
          <div className="col t">
            <div className="card s bad" data-k="off">電腦一關，網站讀不到</div>
            <div className="card s bad" data-k="disk">硬碟一壞，訂單沒了</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=host">
          {" "}
          <div className="ttl">誰來做雜事</div>
          <table data-k="cmp">
            <tbody>
              <tr>
                <th>雜事</th>
                <th>自己裝</th>
                <th>託管</th>
              </tr>
              <tr>
                <td>安裝、升級</td>
                <td>你</td>
                <td>雲端</td>
              </tr>
              <tr>
                <td>安全性更新</td>
                <td>你</td>
                <td>雲端</td>
              </tr>
              <tr>
                <td>每天備份</td>
                <td>你</td>
                <td>雲端</td>
              </tr>
              <tr>
                <td>主機壞了</td>
                <td>你半夜修</td>
                <td>雲端換一台</td>
              </tr>
              <tr>
                <td>資料表、查詢</td>
                <td>你</td>
                <td>你</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=conn">
          {" "}
          <div className="ttl">網站怎麼連過去</div>
          <div className="col t">
            <div className="card s" data-k="three">要知道：地址、帳號、密碼</div>
            <div className="card " data-k="tun">Cloud Run → 🔒 內建連線器 → Cloud SQL</div>
            <div className="card s" data-k="open">不用把資料庫開放給整個網路</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bak">
          {" "}
          <div className="ttl">每天自動備份，保留 7 天</div>
          <div className="chips">
            <span className="tag">11/3</span>
            <span className="tag">11/4</span>
            <span className="tag">11/5</span>
            <span className="tag">11/6</span>
            <span className="tag" data-k="d7">11/7</span>
            <span className="tag r">11/8 💥</span>
            <span className="tag">11/9</span>
          </div>
          <div className="col t">
            <div className="card s" data-k="back">11/8 誤刪訂單 → 還原到 11/7</div>
            <div className="card s" data-k="over">還原會蓋掉之後的資料，時間點要選對</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=on">
          {" "}
          <div className="ttl">資料庫一直開著</div>
          <div className="col t">
            <div className="card s" data-k="run">Cloud Run：沒人用就關掉</div>
            <div className="card s bad" data-k="hot">Cloud SQL：沒人用也開著，照小時收費</div>
            <div className="card s" data-k="tip">正式的從最小規格開始，練習的用完就刪</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">託管資料庫</div>
          <div className="col t">
            <div className="card " data-k="a">託管：雜事交給雲端</div>
            <div className="card " data-k="b">連線器：加密通道</div>
            <div className="card " data-k="c">自動備份：每天一張</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=off" />
          <button data-set="v=host" />
          <button data-set="hi=cmp" />
          <button data-set="hi=three" />
          <button data-set="v=conn" />
          <button data-set="hi=tun" />
          <button data-set="v=bak" />
          <button data-set="hi=back" />
          <button data-set="hi=hot" />
          <button data-set="v=on" />
          <button data-set="hi=tip" />
          <button data-set="hi=a" />
          <button data-set="v=end" />
          <button data-set="hi=over" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
