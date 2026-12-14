// fs27-4k-auction:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一瞬間的拍賣"
export { css, js }

export default function Fs274kAuction() {
  return (
    <>
      {" "}
      <div className="page" data-v="au" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=au">拍賣</button>
          <button type="button" data-set="v=num">預算與成效</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=au">
          {" "}
          <div className="ttl">一場不到一秒的拍賣</div>
          <div className="sub">正在滑手機：台中、28 歲、喜歡甜點</div>
          <div className="col">
            <div className="card " data-k="b1" data-if="n=1|2|3|4|5|6|7|8|9">
              <b>小森烘焙</b>
              {"　出價 NT$8 · 相關度 高"}
            </div>
            <div className="card " data-k="b2" data-if="n=1|2|3|4|5|6|7|8|9">
              <b>連鎖蛋糕店</b>
              {"　出價 NT$12 · 相關度 低"}
            </div>
            <div className="card " data-k="b3" data-if="n=1|2|3|4|5|6|7|8|9">
              <b>健身房</b>
              {"　出價 NT$15 · 相關度 很低"}
            </div>
            <div className="card good" data-k="win" data-if="n=2|3|4|5|6|7|8|9">
              <b>小森烘焙得到版位</b>
              ：出價不是最高，但最對胃口
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=num">
          {" "}
          <div className="ttl">一天 NT$500，跑了 3 天</div>
          <div className="grid">
            <div className="card ctr" data-k="n1" data-if="n=3|4|5|6|7|8|9">
              <div className="num">12,000</div>
              次曝光
            </div>
            <div className="card ctr" data-k="n2" data-if="n=4|5|6|7|8|9">
              <div className="num">180</div>
              次點擊
              <div className="muted">每次約 NT$8.3</div>
            </div>
            <div className="card ctr" data-k="n3" data-if="n=5|6|7|8|9">
              <div className="num">6</div>
              筆預約
              <div className="muted">每筆 NT$250</div>
            </div>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card " data-k="px" data-if="n=6|7|8|9">
            「預約」要能被算到，網站上要裝
            <b>轉換追蹤</b>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">受眾、出價、預算、轉換</div>
          <div className="col">
            <div className="card " data-k="e1">受眾：給誰看</div>
            <div className="card " data-k="e2">出價：一次點擊願意付多少</div>
            <div className="card " data-k="e3">預算：一天最多花多少</div>
            <div className="card " data-k="e4">轉換追蹤：知道換到幾個客人</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">花了 NT$2,000，帶來 400 次點擊、4 筆預約。每筆預約花多少？</div>
          <div className="col">
            <div className="card " data-k="o0">NT$5</div>
            <div className="card " data-k="o1">NT$500</div>
            <div className="card " data-k="o2">NT$2,000</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="hi=win" />
          <button data-set="v=num" />
          <button data-set="n=3" />
          <button data-set="hi=n1" />
          <button data-set="n=4" />
          <button data-set="hi=n2" />
          <button data-set="n=5" />
          <button data-set="hi=n3" />
          <button data-set="n=6" />
          <button data-set="hi=px" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
          <button data-set="hi=o1" />
          <button data-set="hi=o2" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
