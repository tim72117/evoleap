// fs27-3a-tool:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "UTM 工具"
export { css, js }

export default function Fs273aTool() {
  return (
    <>
      {" "}
      <div className="page" data-v="tool" data-hi="none" data-x="0" data-cp="0">
        {" "}
        <nav>
          <button type="button" data-set="v=tool">產生器</button>
          <button type="button" data-set="v=report">成效報表</button>
        </nav>
        {" "}
        <section data-if="v=tool">
          {" "}
          <div className="ttl">UTM 網址產生器</div>
          <div className="row">
            <label className="f">
              來源 source
              <select id="src">
                <option value="">選一個</option>
                <option>line</option>
                <option>ig</option>
                <option>newsletter</option>
              </select>
            </label>
            <label className="f">
              活動 campaign
              <input id="cmp" />
            </label>
          </div>
          <div className="card " data-k="out">
            <div className="muted">
              medium 依來源自動帶入：
              <b data-if="x=1">social</b>
            </div>
            <div className="url" data-if="x=0">—</div>
            <div className="url" data-if="x=1">{"…/reserve?utm_source=line&utm_medium=social&utm_campaign=chestnut-week"}</div>
          </div>
          <div className="row" style={{ marginTop: "8px" }}>
            <button className="btn" data-set="cp=1">複製</button>
            <span className="tag g" data-if="cp=1">已複製</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=report">
          {" "}
          <div className="ttl">各管道成效（10 月）</div>
          <table>
            <tbody>
              <tr>
                <th>來源</th>
                <th>來訪</th>
                <th>預約</th>
                <th>轉換率</th>
              </tr>
              <tr data-k="row-newsletter">
                <td>newsletter</td>
                <td>420</td>
                <td>38</td>
                <td>9.0%</td>
              </tr>
              <tr data-k="row-line">
                <td>line</td>
                <td>610</td>
                <td>31</td>
                <td>5.1%</td>
              </tr>
              <tr data-k="row-google">
                <td>google</td>
                <td>1340</td>
                <td>40</td>
                <td>3.0%</td>
              </tr>
              <tr data-k="row-ig">
                <td>ig</td>
                <td>980</td>
                <td>22</td>
                <td>2.2%</td>
              </tr>
              <tr>
                <td>threads</td>
                <td>150</td>
                <td>2</td>
                <td>1.3%</td>
              </tr>
            </tbody>
          </table>
          <div className="muted">轉換率 = 預約 ÷ 來訪</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=tool" />
          <button data-set="x=1" />
          <button data-set="hi=out" />
          <button data-set="cp=1" />
          <button data-set="v=report" />
          <button data-set="hi=row-newsletter" />
          <button data-set="hi=row-ig" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
