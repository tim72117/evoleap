// fs26-5k-channels:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "客人在哪裡找到你"
export { css, js }

export default function Fs265kChannels() {
  return (
    <>
      {" "}
      <div className="page" data-v="two" data-hi="none">
        {" "}
        <nav>
          <button type="button" data-set="v=two">兩位客人</button>
          <button type="button" data-set="v=shop">有店面</button>
          <button type="button" data-set="v=online">線上工具</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=two">
          {" "}
          <div className="ttl">兩位客人，兩條路</div>
          <div className="col">
            <div className="card " data-k="a">
              <b>小美</b>
              ：「我在附近，想找一家現在有開的麵包店。」
              <div className="muted">打開地圖，看評分、照片、有沒有開</div>
            </div>
            <div className="card " data-k="b">
              <b>阿哲</b>
              ：「有沒有好用的記帳工具？我想先比較看看。」
              <div className="muted">看比較文、工具目錄、新產品發表平台</div>
            </div>
            <div className="card " data-k="def">
              <b>曝光管道</b>
              ：除了自己的網站，能讓陌生人看見你的地方
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=shop">
          {" "}
          <div className="ttl">有店面的小店</div>
          <div className="col">
            <div className="card " data-k="map">
              <b>地圖商家資訊</b>
              ：搜「附近」時出現
              <div className="muted">要地址驗證（明信片或電話）、營業時間、照片</div>
            </div>
            <div className="card " data-k="rev">
              <b>美食評論網站</b>
              ：還在挑店的人
              <div className="muted">先認領店家，才能回覆評論</div>
            </div>
            <div className="card " data-k="loc">
              <b>地方社團、在地媒體</b>
              <div className="muted">遵守版規，不要硬推銷</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=online">
          {" "}
          <div className="ttl">線上的工具或服務</div>
          <div className="col">
            <div className="card " data-k="launch">
              <b>新產品發表平台</b>
              <div className="muted">上架當天要在線回覆留言</div>
            </div>
            <div className="card " data-k="dir">
              <b>工具目錄網站</b>
              <div className="muted">分類、價格方案、Logo 尺寸</div>
            </div>
            <div className="card " data-k="store">
              <b>App 商店／外掛市集</b>
              <div className="muted">有審核：隱私權政策、規定尺寸的截圖</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">去客人本來就在的地方</div>
          <div className="col">
            <div className="card " data-k="e1">先想客人怎麼找你</div>
            <div className="card " data-k="e2">選一兩個管道，資料填完整</div>
            <div className="card " data-k="e3">先查清楚各平台的要求</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">小森烘焙只有一家店，第一個該做的曝光是？</div>
          <div className="col">
            <div className="card " data-k="o0">地圖上的商家資訊</div>
            <div className="card " data-k="o1">新產品發表平台</div>
            <div className="card " data-k="o2">App 商店</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=def" />
          <button data-set="v=shop" />
          <button data-set="hi=map" />
          <button data-set="hi=rev" />
          <button data-set="v=online" />
          <button data-set="hi=launch" />
          <button data-set="hi=store" />
          <button data-set="v=end" />
          <button data-set="hi=e2" />
          <button data-set="hi=e1" />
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
