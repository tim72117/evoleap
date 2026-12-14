// fs26-4a-board:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "招牌可頌分鏡"
export { css, js }

export default function Fs264aBoard() {
  return (
    <>
      {" "}
      <div className="page" data-v="v1" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=v1">第 1 版</button>
          <button type="button" data-set="v=v2">第 2 版</button>
          <button type="button" data-set="v=v3">第 3 版</button>
        </nav>
        {" "}
        <section data-if="v=v1">
          {" "}
          <div className="ttl">第 1 版分鏡</div>
          <table>
            <tbody>
              <tr>
                <th>秒</th>
                <th>畫面</th>
                <th>字幕</th>
              </tr>
              <tr data-k="a">
                <td>0–5</td>
                <td>店門口全景，慢慢推進</td>
                <td>哈囉，歡迎來到小森烘焙</td>
              </tr>
              <tr>
                <td>5–15</td>
                <td>師傅揉麵團</td>
                <td>我們每天早上四點開始準備</td>
              </tr>
              <tr>
                <td>15–25</td>
                <td>可頌出爐</td>
                <td>今天要介紹招牌可頌，使用法國進口奶油，經過三天低溫發酵</td>
              </tr>
              <tr>
                <td>25–30</td>
                <td>可頌特寫</td>
                <td>歡迎來店裡品嚐</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=v2">
          {" "}
          <div className="ttl">第 2 版分鏡</div>
          <table>
            <tbody>
              <tr>
                <th>秒</th>
                <th>畫面</th>
                <th>字幕</th>
              </tr>
              <tr>
                <td>0–2</td>
                <td>撕開特寫，咔滋聲</td>
                <td>這聲音，是 27 層奶油</td>
              </tr>
              <tr>
                <td>2–10</td>
                <td>溫度計 4°C</td>
                <td>祕密 1：奶油冰到 4 度</td>
              </tr>
              <tr>
                <td>10–20</td>
                <td>摺疊，數字跳到 27</td>
                <td>祕密 2：摺 27 層</td>
              </tr>
              <tr data-k="c4">
                <td>20–27</td>
                <td>出爐、撕開</td>
                <td>今天要介紹我們的招牌可頌，它使用法國進口奶油，經過三天低溫發酵，外酥內軟</td>
              </tr>
              <tr>
                <td>27–30</td>
                <td>店門口</td>
                <td>週六開賣，連結在個人頁</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=v3">
          {" "}
          <div className="ttl">第 3 版分鏡</div>
          <table>
            <tbody>
              <tr>
                <th>秒</th>
                <th>畫面</th>
                <th>字幕</th>
              </tr>
              <tr>
                <td>0–2</td>
                <td>撕開特寫，咔滋聲</td>
                <td>這聲音，是 27 層奶油</td>
              </tr>
              <tr>
                <td>2–10</td>
                <td>溫度計 4°C</td>
                <td>祕密 1：奶油冰到 4 度</td>
              </tr>
              <tr>
                <td>10–20</td>
                <td>摺疊，數字跳到 27</td>
                <td>祕密 2：摺 27 層</td>
              </tr>
              <tr data-k="c4">
                <td>20–27</td>
                <td>出爐、撕開</td>
                <td>
                  <span className="hl">外酥，裡面是軟的</span>
                </td>
              </tr>
              <tr>
                <td>27–30</td>
                <td>店門口</td>
                <td>週六開賣，連結在個人頁</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=v1" />
          <button data-set="hi=a" />
          <button data-set="v=v2" />
          <button data-set="hi=c4" />
          <button data-set="v=v3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
