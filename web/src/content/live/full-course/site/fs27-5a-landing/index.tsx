// fs27-5a-landing:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "到達頁"
export { css, js }

export default function Fs275aLanding() {
  return (
    <>
      {" "}
      <div className="page" data-v="a" data-hi="none" data-d="0">
        {" "}
        <nav>
          <button type="button" data-set="v=a">訪客看到 A</button>
          <button type="button" data-set="v=b">訪客看到 B</button>
          <button type="button" data-set="v=rep">報表</button>
        </nav>
        {" "}
        <section data-if="v=a">
          {" "}
          <div className="ttl">小森烘焙</div>
          <div className="card ctr" data-k="h">
            <div className="num">栗子季開賣</div>
            <div className="muted">週六起，每天限量 40 個</div>
            <button className="btn o">立即預約</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=b">
          {" "}
          <div className="ttl">小森烘焙</div>
          <div className="card ctr" data-k="h">
            <div className="num">撕開，聽得到聲音的可頌</div>
            <div className="muted">27 層奶油 · 栗子季限定 · 每天 40 個</div>
            <button className="btn o">留一個給我</button>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rep">
          {" "}
          <div className="ttl">chestnut-title</div>
          <div data-if="d=0">
            <div className="card ctr" data-k="p">每邊到 2,550 人之前，只顯示人數進度</div>
          </div>
          <div data-if="d=1">
            <table>
              <tbody>
                <tr>
                  <th>版本</th>
                  <th>人數</th>
                  <th>預約</th>
                  <th>預約率</th>
                </tr>
                <tr data-k="ra">
                  <td>A</td>
                  <td>2,604</td>
                  <td>157</td>
                  <td>6.0%</td>
                </tr>
                <tr data-k="rb">
                  <td>B</td>
                  <td>2,571</td>
                  <td>208</td>
                  <td>8.1%</td>
                </tr>
              </tbody>
            </table>
            <div className="muted">差距 +2.1 個百分點，p = 0.003</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=a" />
          <button data-set="v=b" />
          <button data-set="hi=h" />
          <button data-set="v=rep" />
          <button data-set="d=1" />
          <button data-set="hi=rb" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
