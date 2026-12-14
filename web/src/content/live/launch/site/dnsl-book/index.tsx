// dnsl-book:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "DNS 紀錄｜xiaosen-bakery.example"
export { css, js }

export default function DnslBook() {
  return (
    <>
      {" "}
      <header className="top">
        {" "}
        <p className="crumb">網域管理 › DNS 紀錄</p>
        {" "}
        <h1>xiaosen-bakery.example</h1>
        {" "}
        <p className="lead">這本「電話簿」記著：別人輸入這個網域時，該去哪裡找網站、信要寄去哪裡。</p>
        {" "}
      </header>
      {" "}
      <main>
        {" "}
        <section id="flow">
          {" "}
          <h2>輸入網址的那一秒</h2>
          {" "}
          <ol className="steps">
            {" "}
            <li id="s1">
              <b>1　瀏覽器問 DNS</b>
              <span>「xiaosen-bakery.example 的 IP 是多少？」</span>
            </li>
            {" "}
            <li id="s2">
              <b>2　DNS 查電話簿回覆</b>
              <span>「203.0.113.10」</span>
            </li>
            {" "}
            <li id="s3">
              <b>3　瀏覽器連到那個 IP</b>
              <span>要到的網頁：停放頁</span>
            </li>
            {" "}
          </ol>
          {" "}
          <button id="lookup" type="button">模擬查一次</button>
          {" "}
        </section>
        {" "}
        <section id="records">
          {" "}
          <h2>電話簿裡的每一行</h2>
          {" "}
          <p className="hint">點一行，看它在做什麼。</p>
          {" "}
          <div className="head">
            <span>類型</span>
            <span>名稱</span>
            <span>TTL</span>
            <span>值</span>
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row" id="r-a" type="button" aria-expanded="false" aria-controls="m-a">
              {" "}
              <span className="type t-site">A</span>
              <span className="name">@</span>
              <span className="ttl">3600</span>
              <span className="val">203.0.113.10</span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-a" hidden>
              {" "}
              <p>
                <b>地址。</b>
                這個名字的 IP。@ 代表網域本身，剛才 DNS 回答的就是這一行。
              </p>
              {" "}
              <p className="warn">改了會怎樣：別人打開網域，會去另一台主機。這是網站開到哪裡的關鍵。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row dim" id="r-aaaa" type="button" aria-expanded="false" aria-controls="m-aaaa">
              {" "}
              <span className="type t-site">AAAA</span>
              <span className="name">@</span>
              <span className="ttl">—</span>
              <span className="val">（沒有這一筆）</span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-aaaa" hidden>
              {" "}
              <p>
                <b>新版地址。</b>
                也是 IP，只是 IPv6，比較長。
              </p>
              {" "}
              <p className="warn">沒有也正常，有 A 紀錄就夠用。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row" id="r-cname" type="button" aria-expanded="false" aria-controls="m-cname">
              {" "}
              <span className="type t-site">CNAME</span>
              <span className="name">www</span>
              <span className="ttl">3600</span>
              <span className="val">parking.registrar-b.example</span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-cname" hidden>
              {" "}
              <p>
                <b>別名。</b>
                它不寫 IP，而是說：www 的地址，去問另一個名字。對方換主機，你不用改。
              </p>
              {" "}
              <p className="warn">改了會怎樣：加 www 的網址會跟著開到別處。和 A 一樣，決定網站開到哪裡。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row" id="r-mx" type="button" aria-expanded="false" aria-controls="m-mx">
              {" "}
              <span className="type t-mail">MX</span>
              <span className="name">@</span>
              <span className="ttl">3600</span>
              <span className="val">10 mx.forward.registrar-b.example</span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-mx" hidden>
              {" "}
              <p>
                <b>收信的郵局。</b>
                寄到這個網域的信，要送去哪裡，就看這一行。前面的 10 是順序，數字小的先試。
              </p>
              {" "}
              <p className="warn">刪掉會怎樣：寄給你的信可能收不到。和網站無關。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row" id="r-txt" type="button" aria-expanded="false" aria-controls="m-txt">
              {" "}
              <span className="type t-mail">TXT</span>
              <span className="name">@</span>
              <span className="ttl">3600</span>
              <span className="val">v=spf1 include:forward.registrar-b.example ~all</span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-txt" hidden>
              {" "}
              <p>
                <b>貼在門上的告示。</b>
                寫給其他服務看，常用來證明網域是你的，或聲明誰可以替你寄信。
              </p>
              {" "}
              <p className="warn">刪掉會怎樣：你寄出的信，可能被對方當成垃圾信。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="rec">
            {" "}
            <button className="row" id="r-ns" type="button" aria-expanded="false" aria-controls="m-ns">
              {" "}
              <span className="type t-admin">NS</span>
              <span className="name">@</span>
              <span className="ttl">86400</span>
              <span className="val">
                ns1.registrar-b.example
                <br />
                ns2.registrar-b.example
              </span>
              {" "}
            </button>
            {" "}
            <div className="more" id="m-ns" hidden>
              {" "}
              <p>
                <b>誰在管這本電話簿。</b>
                現在是網域商。
              </p>
              {" "}
              <p className="warn">改了會怎樣：等於換一個地方管整本電話簿。沒事不要動。</p>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section id="ttl">
          {" "}
          <h2>TTL：別人會記住多久</h2>
          {" "}
          <p className="hint">選一個 TTL，看改了紀錄以後，最慢要等多久。</p>
          {" "}
          <div className="chips" role="group" aria-label="選 TTL">
            {" "}
            <button type="button" id="t-300" data-s="300">300</button>
            {" "}
            <button type="button" id="t-3600" data-s="3600" className="on">3600</button>
            {" "}
            <button type="button" id="t-86400" data-s="86400">86400</button>
            {" "}
          </div>
          {" "}
          <p className="out" id="ttl-out" aria-live="polite">TTL 3600 秒 = 1 小時。你改了紀錄，別人最慢大約 1 小時，才會看到新的。</p>
          {" "}
        </section>
        {" "}
      </main>
      {" "}
    </>
  )
}
