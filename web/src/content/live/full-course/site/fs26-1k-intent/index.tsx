// fs26-1k-intent:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "搜尋意圖"
export { css, js }

export default function Fs261kIntent() {
  return (
    <>
      {" "}
      <div className="page" data-v="kw" data-hi="none" data-n="0" data-m="0">
        {" "}
        <nav>
          <button type="button" data-set="v=kw">兩個人</button>
          <button type="button" data-set="v=sort">四種意圖</button>
          <button type="button" data-set="v=outline">文章骨架</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=kw">
          {" "}
          <div className="ttl">同樣是「可頌」，想要的不一樣</div>
          <div className="col">
            <div className="card " data-k="a">
              <div className="msg me">可頌 熱量</div>
              <div className="muted">他要的是一個數字</div>
            </div>
            <div className="card " data-k="b">
              <div className="msg me">可頌 宅配 訂購</div>
              <div className="muted">他已經準備好要買了</div>
            </div>
            <div className="card " data-k="def">
              <b>搜尋意圖</b>
              ：打下這幾個字的人，真正想做的事
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=sort">
          {" "}
          <div className="ttl">放進哪一個箱子？</div>
          <div className="sub">可頌 熱量　·　可頌 推薦 台中　·　小森烘焙 營業時間　·　可頌 宅配 訂購</div>
          <div className="grid">
            <div className="card " data-k="know">
              <b>想知道</b>
              <div className="muted">想學、想懂</div>
              <div data-if="n=1|2|3|4|5" className="tag">可頌 熱量</div>
              {" "}
            </div>
            <div className="card " data-k="cmp">
              <b>想比較</b>
              <div className="muted">還在挑</div>
              <div data-if="n=2|3|4|5" className="tag">可頌 推薦 台中</div>
              {" "}
            </div>
            <div className="card " data-k="nav">
              <b>想找某個網站</b>
              <div className="muted">已經知道你</div>
              <div data-if="n=3|4|5" className="tag">小森烘焙 營業時間</div>
              {" "}
            </div>
            <div className="card " data-k="buy">
              <b>想買</b>
              <div className="muted">準備掏錢</div>
              <div data-if="n=4|5" className="tag">可頌 宅配 訂購</div>
              {" "}
            </div>
          </div>
          <div className="card " data-k="one" data-if="n=5">
            一篇文章，只對準
            <b>一種</b>
            意圖
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=outline">
          {" "}
          <div className="ttl">對準「可頌 推薦 台中」的文章</div>
          <div className="col">
            <div className="card " data-k="o1" data-if="m=1|2|3|4|5">
              <b>標題</b>
              {"　台中可頌推薦：5 家吃過的比較"}
            </div>
            <div className="card " data-k="o2" data-if="m=2|3|4|5">
              <b>開頭</b>
              {"　第一段直接給結論"}
            </div>
            <div className="card " data-k="o3" data-if="m=3|4|5">
              <b>小標</b>
              {"　比較表 · 特色 · 怎麼挑 · 預約方式"}
            </div>
            <div className="card " data-k="o4" data-if="m=4|5">
              <b>你的觀點</b>
              {"　你親自吃過、做過的經驗"}
            </div>
            <div className="card " data-k="o5" data-if="m=5">
              <b>結尾</b>
              {"　常見問題＋下一步（看菜單、預約）"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先猜對人想要什麼</div>
          <div className="col">
            <div className="card " data-k="e1">想知道、想比較、想找你、想買</div>
            <div className="card " data-k="e2">一篇文章只對準一種</div>
            <div className="card " data-k="e3">開頭給結論，中間留給你的觀點</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">「小森烘焙 營業時間」要放進哪一個箱子？</div>
          <div className="col">
            <div className="card " data-k="o0">想知道</div>
            <div className="card " data-k="o1">想找某個網站</div>
            <div className="card " data-k="o2">想買</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=def" />
          <button data-set="v=sort" />
          <button data-set="n=1" />
          <button data-set="hi=know" />
          <button data-set="n=2" />
          <button data-set="hi=cmp" />
          <button data-set="n=3" />
          <button data-set="hi=nav" />
          <button data-set="n=4" />
          <button data-set="hi=buy" />
          <button data-set="n=5" />
          <button data-set="hi=one" />
          <button data-set="v=outline" />
          <button data-set="m=1" />
          <button data-set="hi=o1" />
          <button data-set="m=2" />
          <button data-set="hi=o2" />
          <button data-set="m=3" />
          <button data-set="hi=o3" />
          <button data-set="m=4" />
          <button data-set="hi=o4" />
          <button data-set="m=5" />
          <button data-set="hi=o5" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=o0" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
