// fs25-1k-card:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網址的名片"
export { css, js }

export default function Fs251kCard() {
  return (
    <>
      {" "}
      <div className="page" data-v="chat" data-hi="none" data-m="0" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=chat">群組裡</button>
          <button type="button" data-set="v=head">名片與 head</button>
          <button type="button" data-set="v=canon">正本網址</button>
          <button type="button" data-set="v=fix">改了哪幾行</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=chat">
          {" "}
          <div className="sub">烘焙同好群組</div>
          {" "}
          <div className="msg me" data-k="mine">
            大家看～我們的新菜單！
            <br />
            <span className="mono">komori-bakery.example/menu</span>
          </div>
          {" "}
          <div className="msg" data-k="a" data-if="m=1|2">
            <span className="muted">阿芳</span>
            <br />
            這是什麼網站？只看到一串網址，沒有圖也沒有標題耶
          </div>
          {" "}
          <div className="msg" data-k="b" data-if="m=2">
            <span className="muted">小傑</span>
            <br />
            我用 Google 搜「小森烘焙」，標題只寫 Home 😅
          </div>
          {" "}
          <div className="card" data-k="why" data-if="m=2">網頁沒有自我介紹，別人只能看到最少的資訊</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=head">
          {" "}
          <div className="card" data-k="res">
            <span className="muted">komori-bakery.example › menu</span>
            <br />
            <span className="stitle" data-k="st">本週麵包菜單｜小森烘焙</span>
            <br />
            <span className="muted" data-k="desc">每天早上七點出爐。可頌、肉桂捲、鄉村麵包。</span>
          </div>
          {" "}
          <div className="card og mt" data-k="ogcard">
            <div className="ogimg" data-k="ogimg">🥐 1200 × 630</div>
            <b>本週麵包菜單｜小森烘焙</b>
          </div>
          {" "}
          <div className="code mt" data-k="code">
            {"<head>"}
            <div className="ln" data-k="t" data-if="n=1|2|3|4">{"<title>本週麵包菜單｜小森烘焙</title>"}</div>
            <div className="ln" data-k="d" data-if="n=2|3|4">{"<meta name=\"description\" …>"}</div>
            <div className="ln" data-k="o" data-if="n=3|4">{"<meta property=\"og:image\" …>"}</div>
            <div className="ln" data-k="c" data-if="n=4">{"<link rel=\"canonical\" …>"}</div>
            {"</head>"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=canon">
          {" "}
          <div className="ttl">同一頁，好幾個網址</div>
          {" "}
          <div className="row mono">
            <span>/menu?ref=line</span>
            <span>多了追蹤參數</span>
          </div>
          <div className="row mono">
            <span>/Menu</span>
            <span>大小寫不同</span>
          </div>
          <div className="row mono">
            <span>/menu/</span>
            <span>結尾多斜線</span>
          </div>
          {" "}
          <div className="card mt" data-k="main">
            <span className="tag g">正本</span>
            {" "}
            <span className="mono">/menu</span>
            <br />
            canonical：這幾個都算同一頁，分數算給正本
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fix">
          {" "}
          <div className="code">
            {"<head>\n"}
            <span className="del">{"- <title>Home</title>"}</span>
            {"\n"}
            <span className="add">{"+ <title>本週麵包菜單｜小森烘焙</title>"}</span>
            {"\n"}
            <span className="add">{"+ <meta name=\"description\" …>"}</span>
            {"\n"}
            <span className="add">{"+ <link rel=\"canonical\" …>"}</span>
            {"\n"}
            <span className="add">{"+ <meta property=\"og:image\" …>"}</span>
            {"\n</head>"}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="col">
            <div className="card">
              <b>title</b>
              ：這頁是什麼
            </div>
            <div className="card">
              <b>description</b>
              ：點進來會看到什麼
            </div>
            {" "}
            <div className="card">
              <b>Open Graph</b>
              ：分享卡片的標題、說明與圖
            </div>
            <div className="card">
              <b>canonical</b>
              ：同一頁的正本網址
            </div>
            {" "}
            <div className="card" data-k="rule">每頁寫自己的內容，再接網站名稱</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=mine" />
          <button data-set="m=1" />
          <button data-set="hi=a" />
          <button data-set="m=2" />
          <button data-set="hi=b" />
          <button data-set="hi=why" />
          <button data-set="v=head" />
          <button data-set="hi=code" />
          <button data-set="n=1" />
          <button data-set="hi=st" />
          <button data-set="hi=t" />
          <button data-set="n=2" />
          <button data-set="hi=desc" />
          <button data-set="n=3" />
          <button data-set="hi=ogcard" />
          <button data-set="hi=ogimg" />
          <button data-set="n=4" />
          <button data-set="v=canon" />
          <button data-set="hi=main" />
          <button data-set="v=fix" />
          <button data-set="v=end" />
          <button data-set="hi=rule" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
