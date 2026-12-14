// fs26-4k-reel:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "30 秒短影音"
export { css, js }

export default function Fs264kReel() {
  return (
    <>
      {" "}
      <div className="page" data-v="reel" data-hi="none" data-f="0">
        {" "}
        <nav>
          <button type="button" data-set="v=reel">分鏡</button>
          <button type="button" data-set="v=hook">鉤子</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=reel">
          {" "}
          <div className="ttl">30 秒，切成四段</div>
          <div data-if="f=0">
            <div className="col">
              <div className="card " data-k="x">
                <span className="tag">還沒開始</span>
                <div className="screen">
                  先看一支做好的
                  <div className="subline" data-k="sub" />
                </div>
              </div>
            </div>
          </div>
          <div data-if="f=1">
            <div className="col">
              <div className="card " data-k="s1">
                <span className="tag">0–3 秒 · 鉤子</span>
                <div className="screen">
                  可頌特寫
                  <div className="subline" data-k="sub">這個可頌為什麼會「咔滋」響？</div>
                </div>
              </div>
            </div>
          </div>
          <div data-if="f=2">
            <div className="col">
              <div className="card " data-k="s2">
                <span className="tag">3–20 秒 · 內容</span>
                <div className="screen">
                  冰箱溫度計
                  <div className="subline" data-k="sub">祕密 1：奶油要冰到 4 度</div>
                </div>
              </div>
            </div>
          </div>
          <div data-if="f=3">
            <div className="col">
              <div className="card " data-k="s2">
                <span className="tag">3–20 秒 · 內容</span>
                <div className="screen">
                  擀麵、摺疊
                  <div className="subline" data-k="sub">祕密 2：摺 27 層</div>
                </div>
              </div>
            </div>
          </div>
          <div data-if="f=4">
            <div className="col">
              <div className="card " data-k="s3">
                <span className="tag">20–27 秒 · 結果</span>
                <div className="screen">
                  撕開可頌
                  <div className="subline" data-k="sub">咔滋——</div>
                </div>
              </div>
            </div>
          </div>
          <div data-if="f=5">
            <div className="col">
              <div className="card " data-k="s4">
                <span className="tag">27–30 秒 · 下一步</span>
                <div className="screen">
                  店門口
                  <div className="subline" data-k="sub">週六開賣，連結在個人頁</div>
                </div>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hook">
          {" "}
          <div className="ttl">三種常見的鉤子</div>
          <div className="col">
            <div className="card " data-k="h1">丟一個問題</div>
            <div className="card " data-k="h2">先給結果的畫面</div>
            <div className="card " data-k="h3">說一句反常識的話：「可頌其實不該剛出爐就吃」</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">靜音也看得懂</div>
          <div className="col">
            <div className="card " data-k="e1">0–3 秒：鉤子</div>
            <div className="card " data-k="e2">每 2–3 秒換畫面，一段一件事</div>
            <div className="card " data-k="e3">結果＋下一步</div>
            <div className="card " data-k="e4">字幕一次一句、放中間偏下、字要大</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">影片開頭是「哈囉，我是小森烘焙的老闆，今天要跟各位分享……」，問題在哪？</div>
          <div className="col">
            <div className="card " data-k="o0">前 3 秒沒有鉤子</div>
            <div className="card " data-k="o1">語氣不夠活潑</div>
            <div className="card " data-k="o2">字幕太大</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="f=1" />
          <button data-set="hi=s1" />
          <button data-set="v=hook" />
          <button data-set="v=reel" />
          <button data-set="f=2" />
          <button data-set="f=3" />
          <button data-set="hi=s2" />
          <button data-set="f=4" />
          <button data-set="f=5" />
          <button data-set="hi=s4" />
          <button data-set="hi=sub" />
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
