// fs27-5k-ab:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "A/B 測試"
export { css, js }

export default function Fs275kAb() {
  return (
    <>
      {" "}
      <div className="page" data-v="split" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=split">分流</button>
          <button type="button" data-set="v=res">結果</button>
          <button type="button" data-set="v=err">常見的錯</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=split">
          {" "}
          <div className="ttl">兩個版本，哪個比較好？</div>
          <div className="sub">到達頁：點了廣告後第一個看到的頁面</div>
          <div className="grid">
            <div className="card " data-k="a">
              <b>A</b>
              {"　栗子季開賣"}
            </div>
            <div className="card " data-k="b">
              <b>B</b>
              {"　撕開聽得到聲音"}
            </div>
          </div>
          <div style={{ height: "8px" }} />
          <div className="card " data-k="split">
            <b>分流</b>
            ：每個訪客像丟硬幣一樣，隨機看 A 或 B
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=res">
          {" "}
          <div className="ttl">結果</div>
          <div data-if="n=0">
            <div className="grid">
              <div className="card ctr" data-k="a">
                <b>A</b>
                {"　還沒開始"}
              </div>
              <div className="card ctr" data-k="b">
                <b>B</b>
                {"　還沒開始"}
              </div>
            </div>
          </div>
          <div data-if="n=1">
            <div className="grid">
              <div className="card ctr" data-k="a">
                <b>A</b>
                {"　10 人看 · 3 人預約 · "}
                <b>30%</b>
              </div>
              <div className="card ctr" data-k="b">
                <b>B</b>
                {"　10 人看 · 5 人預約 · "}
                <b>50%</b>
              </div>
            </div>
            <div style={{ height: "8px" }} />
            <div className="card " data-k="few">
              只差兩個人：換一天可能就反過來。比較的人數叫
              <b>樣本數</b>
            </div>
          </div>
          <div data-if="n=2">
            <div className="grid">
              <div className="card ctr" data-k="a">
                <b>A</b>
                {"　1,000 人 · 60 人 · "}
                <b>6.0%</b>
              </div>
              <div className="card ctr" data-k="b">
                <b>B</b>
                {"　1,000 人 · 63 人 · "}
                <b>6.3%</b>
              </div>
            </div>
            <div style={{ height: "8px" }} />
            <div className="card " data-k="ci">
              <div className="rng">
                <span>A</span>
                <div className="tr">
                  <i style={{ left: "20%", width: "40%" }} />
                </div>
              </div>
              <div className="rng">
                <span>B</span>
                <div className="tr">
                  <i style={{ left: "26%", width: "40%" }} />
                </div>
              </div>
            </div>
            <div className="muted">兩段範圍大部分重疊：差距可能只是運氣</div>
          </div>
          <div data-if="n=3">
            <div className="grid">
              <div className="card ctr" data-k="a">
                <b>A</b>
                {"　3,000 人 · 180 人 · "}
                <b>6.0%</b>
              </div>
              <div className="card ctr" data-k="b">
                <b>B</b>
                {"　3,000 人 · 243 人 · "}
                <b>8.1%</b>
              </div>
            </div>
            <div style={{ height: "8px" }} />
            <div className="card " data-k="ci">
              <div className="rng">
                <span>A</span>
                <div className="tr">
                  <i style={{ left: "15%", width: "25%" }} />
                </div>
              </div>
              <div className="rng">
                <span>B</span>
                <div className="tr">
                  <i style={{ left: "60%", width: "25%" }} />
                </div>
              </div>
            </div>
            <div className="muted">
              兩段範圍分開了：
              <b>統計顯著</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=err">
          {" "}
          <div className="ttl">三個常見的錯</div>
          <div className="col">
            <div className="card bad" data-k="x1">人太少就下結論</div>
            <div className="card bad" data-k="x2">每天偷看，一好看就停</div>
            <div className="card bad" data-k="x3">一次改好多地方</div>
            <div className="card good" data-k="ok">先決定要多少人，到了再看</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">B 真的比較好嗎</div>
          <div className="col">
            <div className="card " data-k="e1">分流：隨機分兩邊</div>
            <div className="card " data-k="e2">樣本數：人要夠多</div>
            <div className="card " data-k="e3">統計顯著：差距不太可能只是運氣</div>
            <div className="card " data-k="e4">一次只改一個地方</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">測了一天，B 領先兩個人。下一步怎麼做？</div>
          <div className="col">
            <div className="card " data-k="o0">宣布 B 贏，全部改用 B</div>
            <div className="card " data-k="o1">繼續測到預定的人數</div>
            <div className="card " data-k="o2">順便把按鈕和圖片也改掉</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=split" />
          <button data-set="v=res" />
          <button data-set="n=1" />
          <button data-set="hi=few" />
          <button data-set="n=2" />
          <button data-set="hi=ci" />
          <button data-set="n=3" />
          <button data-set="v=err" />
          <button data-set="hi=ok" />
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
