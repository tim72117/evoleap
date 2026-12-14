// fs25-3k-rich:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "搜尋結果的星星和價格"
export { css, js }

export default function Fs253kRich() {
  return (
    <>
      {" "}
      <div className="page" data-v="serp" data-hi="none" data-n="0" data-s="0">
        {" "}
        <nav>
          <button type="button" data-set="v=serp">你會點哪個</button>
          <button type="button" data-set="v=json">JSON-LD</button>
          <button type="button" data-set="v=types">常用類型</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=serp">
          {" "}
          <div className="sub">搜尋「奶油可頌」</div>
          {" "}
          <div className="card" data-k="plain">
            <span className="muted">上：一般的結果</span>
            <br />
            <span className="stitle">奶油可頌｜小森烘焙</span>
            <br />
            使用法國奶油，每天早上出爐。
          </div>
          {" "}
          <div className="card mt" data-k="rich">
            <span className="muted">下：複合式結果</span>
            <br />
            <span className="stitle">奶油可頌｜小森烘焙</span>
            <br />
            <span data-k="stars">
              <span style={{ color: "#c77700" }}>★★★★★</span>
              {" 4.8 · 126 則評論 · NT$65 · 有現貨"}
            </span>
            <br />
            使用法國奶油，每天早上出爐。
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=json">
          {" "}
          <div className="code">
            {"<script type=\"application/ld+json\">\n{ "}
            <span data-k="type" className="ln">"@type": "Product",</span>
            {"\n  \"name\": \"奶油可頌\",\n  "}
            <span data-k="rating" className="ln" data-if="n=1|2">{"\"aggregateRating\": { \"ratingValue\": 4.8, \"reviewCount\": 126 },"}</span>
            {"\n  "}
            <span data-k="offer" className="ln" data-if="n=2">{"\"offers\": { \"price\": 65, \"priceCurrency\": \"TWD\", \"availability\": \"InStock\" }"}</span>
            {"\n}"}
          </div>
          {" "}
          <div className="card mt" data-k="bio">網頁內文像自傳，結構化資料像履歷表的欄位</div>
          {" "}
          <div className="card mt" data-k="same" data-if="s=1">要和頁面上看得到的內容一致，亂寫可能被搜尋引擎處罰</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=types">
          {" "}
          <div className="col">
            <div className="card">
              <b>Product</b>
              ：商品、價格、評分
            </div>
            <div className="card">
              <b>FAQPage</b>
              ：常見問題
            </div>
            {" "}
            <div className="card">
              <b>LocalBusiness</b>
              ：店家地址、營業時間
            </div>
            <div className="card">
              <b>Event</b>
              ：活動日期與地點
            </div>
            {" "}
            <div className="card" data-k="pick">依內容選一種，不是越多越好；加了不保證一定顯示</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="col">
            <div className="card">JSON-LD：給機器看的欄位表</div>
            <div className="card">內容要和頁面一致</div>
            <div className="card">用測試工具確認沒有錯誤</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=stars" />
          <button data-set="hi=rich" />
          <button data-set="v=json" />
          <button data-set="hi=bio" />
          <button data-set="hi=type" />
          <button data-set="n=1" />
          <button data-set="hi=rating" />
          <button data-set="n=2" />
          <button data-set="hi=offer" />
          <button data-set="s=1" />
          <button data-set="hi=same" />
          <button data-set="v=types" />
          <button data-set="hi=pick" />
          <button data-set="v=end" />
          <button data-set="v=serp" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
