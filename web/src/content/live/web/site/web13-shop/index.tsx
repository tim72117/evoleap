// web13-shop:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森選物"
export { css, js }

export default function Web13Shop() {
  return (
    <>
      {" "}
      <div className="page" data-mode="plain" data-hi="none" data-sr="none" data-bot="off">
        {" "}
        <div className="tools">
          <button type="button" data-set="mode=divs">全用 div 寫</button>
          <button type="button" data-set="mode=sem sr=none">語意化標籤</button>
          <button type="button" data-set="mode=wire hi=none">只看骨架</button>
          <button type="button" data-set="sr=sem">螢幕閱讀器念念看</button>
        </div>
        {" "}
        <div className="site">
          {" "}
          <header className="blk" id="b-header" data-div="div" data-sem="header" data-name="頁首">
            {"\n        "}
            <div className="logo">
              <span className="mark" />
              小森選物
            </div>
            {"\n        "}
            <nav className="blk" id="b-nav" data-div="div" data-sem="nav" data-name="導覽">
              {"\n          "}
              <a href="#new">新品</a>
              <a href="#new">杯子</a>
              <a href="#new">盤子</a>
              <a href="#story">關於我們</a>
              <a className="booking" href="#story">預約</a>
              {"\n        "}
            </nav>
            {"\n        "}
            <div className="cart">購物車 2</div>
            {"\n      "}
          </header>
          {" "}
          <div className="middle">
            {" "}
            <main className="blk" id="b-main" data-div="div" data-sem="main" data-name="主要內容">
              {"\n          "}
              <section className="blk sec" id="b-sec1" data-div="div" data-sem="section" data-name="區段">
                {"\n            "}
                <h2>本週新品</h2>
                {"\n            "}
                <div className="cards">
                  {"\n              "}
                  <div className="card">
                    <div className="pic p1" />
                    <p>柴燒馬克杯</p>
                    <b>NT$ 680</b>
                  </div>
                  {"\n              "}
                  <div className="card">
                    <div className="pic p2" />
                    <p>粗陶小盤</p>
                    <b>NT$ 420</b>
                  </div>
                  {"\n              "}
                  <div className="card">
                    <div className="pic p3" />
                    <p>木紋湯匙</p>
                    <b>NT$ 180</b>
                  </div>
                  {"\n            "}
                </div>
                {"\n          "}
              </section>
              {"\n          "}
              <section className="blk sec" id="b-sec2" data-div="div" data-sem="section" data-name="區段">
                {"\n            "}
                <h2>職人故事</h2>
                {"\n            "}
                <p className="story">在苗栗的窯場，每一只杯子都燒上三天三夜。</p>
                {"\n          "}
              </section>
              {"\n        "}
            </main>
            {" "}
            <aside className="blk" id="b-aside" data-div="div" data-sem="aside" data-name="側欄">
              {"\n          "}
              <h3>熱銷排行</h3>
              {"\n          "}
              <ol>
                <li>手捏茶杯</li>
                <li>柴燒馬克杯</li>
                <li>麻布杯墊</li>
              </ol>
              {"\n        "}
            </aside>
            {" "}
          </div>
          {" "}
          <footer className="blk" id="b-footer" data-div="div" data-sem="footer" data-name="頁尾">{"\n        台中市西區小森路 12 號　·　04-2222-0000　·　© 小森選物\n      "}</footer>
          {" "}
        </div>
        {" "}
        <div className="reader" id="reader">
          {" "}
          <div className="r-head">
            <span className="spk" />
            螢幕閱讀器
          </div>
          {" "}
          <div className="r-div">
            {" "}
            <p>群組</p>
            <p>群組</p>
            <p>「小森選物」</p>
            <p>群組</p>
            <p>連結「新品」</p>
            <p>連結「杯子」</p>
            <p>連結「盤子」</p>
            <p>連結「關於我們」</p>
            <p>群組</p>
            <p>「購物車 2」</p>
            <p>群組</p>
            <p className="dim">……還要聽多久才到商品？</p>
            {" "}
          </div>
          {" "}
          <div className="r-sem">
            {" "}
            <p className="r-title">這一頁的地標</p>
            {" "}
            <p className="lm">頁首</p>
            <p className="lm">導覽</p>
            <p className="lm go">主要內容</p>
            <p className="lm">補充內容（側欄）</p>
            <p className="lm">頁尾</p>
            {" "}
            <p className="r-jump">→ 跳到主要內容：「本週新品」</p>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="bot" id="bot">
          {" "}
          <div className="b-head">搜尋結果的樣子</div>
          {" "}
          <div className="result" id="result">
            {" "}
            <div className="r-url">shop.example › new</div>
            {" "}
            <div className="r-t">小森選物｜本週新品</div>
            {" "}
            <div className="r-s">本週新品：柴燒馬克杯、粗陶小盤、木紋湯匙。在苗栗的窯場，每一只杯子都燒上三天三夜。</div>
            {" "}
          </div>
          {" "}
          <div className="b-note">
            <span className="ok">主要內容</span>
            {" 拿來當摘要"}
            <br />
            <span className="no">導覽、頁尾</span>
            {" 每頁都一樣，不是重點"}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
      <div hidden>
        {" "}
        <button data-set="mode=plain hi=none sr=none bot=off" />
        {" "}
        <button data-set="mode=divs" />
        {" "}
        <button data-set="mode=sem" />
        {" "}
        <button data-set="mode=wire" />
        {" "}
        <button data-set="hi=none" />
        {" "}
        <button data-set="hi=header" />
        {" "}
        <button data-set="hi=nav" />
        {" "}
        <button data-set="hi=main" />
        {" "}
        <button data-set="hi=section" />
        {" "}
        <button data-set="hi=aside" />
        {" "}
        <button data-set="hi=footer" />
        {" "}
        <button data-set="sr=none" />
        {" "}
        <button data-set="sr=div" />
        {" "}
        <button data-set="sr=sem" />
        {" "}
        <button data-set="sr=jump" />
        {" "}
        <button data-set="bot=on" />
        {" "}
        <button data-set="bot=off" />
        <button data-set="book=on" />
        {" "}
        <button data-set="mode=sem sr=none" />
        {" "}
        <button data-set="mode=wire hi=none" />
        {" "}
        <button data-set="mode=sem sr=sem" />
        {" "}
        <button data-set="sr=none bot=on" />
        {" "}
      </div>
      {" "}
    </>
  )
}
