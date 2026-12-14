// fs27-2k-journey:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "訂閱後的 30 天"
export { css, js }

export default function Fs272kJourney() {
  return (
    <>
      {" "}
      <div className="page" data-v="auto" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=auto">自動信</button>
          <button type="button" data-set="v=d0">第 0 天</button>
          <button type="button" data-set="v=d2">第 2 天</button>
          <button type="button" data-set="v=d7">第 7 天</button>
          <button type="button" data-set="v=d30">第 30 天</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=auto">
          {" "}
          <div className="ttl">事先寫好，系統自己寄</div>
          <div className="sub">設定什麼時候、寄給誰</div>
          <div className="col">
            <div className="card " data-k="a1">歡迎信 → 介紹信 → 提醒信 → 回流信</div>
            <div className="card " data-k="a2">
              <b>開信率</b>
              ：收到信的人裡，有多少人打開
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=d0">
          {" "}
          <div className="ttl">第 0 天：歡迎信</div>
          <div className="col">
            <div className="card " data-k="u">
              <b>小美</b>
              ：「剛剛訂閱了，不知道會收到什麼？」
            </div>
            <div className="card " data-k="m">
              <b>歡迎信</b>
              {"　馬上寄：謝謝、之後會收到什麼、一張小優惠"}
            </div>
            <div className="card " data-k="why">開信率通常最高的一封</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=d2">
          {" "}
          <div className="ttl">第 2 天：介紹信</div>
          <div className="col">
            <div className="card " data-k="u">
              <b>小美</b>
              ：「還送我折價券，好貼心！」
            </div>
            <div className="card " data-k="m">
              <b>介紹信</b>
              {"　店的故事、最受歡迎的三款"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=d7">
          {" "}
          <div className="ttl">第 7 天：依行為寄提醒</div>
          <div className="col">
            <div className="card " data-k="u">
              <b>小美</b>
              ：「上禮拜太忙，折價券忘記用了……」
            </div>
            <div className="card " data-k="m">
              <b>提醒信</b>
              {"　優惠快到期了"}
            </div>
            <div className="grid">
              <div className="card " data-k="no">
                <b>已用</b>
                {" → 不寄"}
              </div>
              <div className="card " data-k="yes">
                <b>沒用</b>
                {" → 寄提醒"}
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=d30">
          {" "}
          <div className="ttl">第 30 天：回流信</div>
          <div className="col">
            <div className="card " data-k="u">
              <b>小美</b>
              ：「最近都沒去，不知道有沒有新東西。」
            </div>
            <div className="card " data-k="m">
              <b>回流信</b>
              {"　好久不見，我們有新品了"}
            </div>
            <div className="card " data-k="less">再沒反應：少寄一點</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">在對的時間寄對的信</div>
          <div className="col">
            <div className="card " data-k="e1">歡迎信：馬上寄</div>
            <div className="card " data-k="e2">介紹信：還記得你的時候</div>
            <div className="card " data-k="e3">提醒信：看行為再決定</div>
            <div className="card " data-k="e4">回流信：很久沒互動</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">小美第 3 天就用了折價券，第 7 天還要寄「快到期」提醒嗎？</div>
          <div className="col">
            <div className="card " data-k="o0">要，每個人都寄</div>
            <div className="card " data-k="o1">不用，她已經用了</div>
            <div className="card " data-k="o2">改成第 30 天再提醒</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=d0" />
          <button data-set="hi=u" />
          <button data-set="hi=m" />
          <button data-set="hi=why" />
          <button data-set="v=d2" />
          <button data-set="v=d7" />
          <button data-set="hi=yes" />
          <button data-set="hi=no" />
          <button data-set="v=d30" />
          <button data-set="hi=less" />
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
