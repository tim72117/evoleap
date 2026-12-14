// fs25-2k-crawl:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "機器人怎麼逛你的網站"
export { css, js }

export default function Fs252kCrawl() {
  return (
    <>
      {" "}
      <div className="page" data-v="bot" data-hi="none" data-n="0" data-r="0" data-f="0">
        {" "}
        <nav>
          <button type="button" data-set="v=bot">機器人逛網站</button>
          <button type="button" data-set="v=gone">頁面不見了</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=bot">
          {" "}
          <div className="card" data-k="bot">🤖 爬蟲：沿著連結一頁一頁走</div>
          <div className="card mt" data-k="robots" data-if="n=1|2|3">
            <b>robots.txt</b>
            <br />
            門口的告示：哪些路不要走（例如後台）。只是告示，不是門鎖
          </div>
          <div className="card mt" data-k="map" data-if="n=2|3">
            <b>sitemap.xml</b>
            <br />
            網站地圖：所有想被找到的頁面
          </div>
          <div className="card mt" data-k="noindex" data-if="n=3">
            <b>noindex</b>
            <br />
            像購物車：可以看，但不要放進搜尋結果
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=gone">
          {" "}
          <div className="code">
            {"請求：GET /old-news\n"}
            <span data-if="r=1">回應：404 Not Found（這頁不存在）</span>
          </div>
          {" "}
          <div className="card mt" data-k="codes" data-if="r=1">
            <span className="tag g">200</span>
            {" 找到了　"}
            <span className="tag r">404</span>
            {" 不存在"}
            <br />
            機器人看到 404，就把這頁從搜尋結果拿掉
          </div>
          {" "}
          <div className="card mt" data-k="fake" data-if="f=1">
            <b>小心「假的 404」</b>
            <br />
            畫面寫著「找不到頁面」，狀態碼卻是 200。機器人以為是真內容，收進搜尋結果
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="col">
            <div className="card" data-k="r">
              <b>robots.txt</b>
              ：門口的告示
            </div>
            <div className="card">
              <b>sitemap.xml</b>
              ：頁面清單
            </div>
            {" "}
            <div className="card">
              <b>noindex</b>
              ：看可以，別收錄
            </div>
            <div className="card">
              <b>404</b>
              ：這頁不存在
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=bot" />
          <button data-set="n=1" />
          <button data-set="hi=robots" />
          <button data-set="n=2" />
          <button data-set="hi=map" />
          <button data-set="n=3" />
          <button data-set="hi=noindex" />
          <button data-set="v=gone" />
          <button data-set="r=1" />
          <button data-set="hi=codes" />
          <button data-set="f=1" />
          <button data-set="hi=fake" />
          <button data-set="v=end" />
          <button data-set="hi=r" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
