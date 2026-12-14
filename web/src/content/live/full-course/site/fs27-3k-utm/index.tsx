// fs27-3k-utm:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "客人從哪裡來"
export { css, js }

export default function Fs273kUtm() {
  return (
    <>
      {" "}
      <div className="page" data-v="flyer" data-hi="none" data-f="0" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=flyer">傳單</button>
          <button type="button" data-set="v=url">拆網址</button>
          <button type="button" data-set="v=att">功勞給誰</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=flyer">
          {" "}
          <div className="ttl">三個地方發傳單</div>
          <div className="col">
            <div className="card " data-k="f1" data-if="f=1|2|3">
              {"車站發的：折扣碼 "}
              <b>STATION</b>
            </div>
            <div className="card " data-k="f2" data-if="f=2|3">
              {"市集發的：折扣碼 "}
              <b>MARKET</b>
            </div>
            <div className="card " data-k="f3" data-if="f=3">
              {"學校發的：折扣碼 "}
              <b>SCHOOL</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=url">
          {" "}
          <div className="ttl">網址後面的「來源標籤」</div>
          <div className="card " data-k="url">
            <div className="url">
              komori-bakery.example/reserve?
              <span data-k="p1" data-if="n=1|2|3|4|5|6" className="utm">utm_source=line</span>
              <span data-k="p2" data-if="n=2|3|4|5|6" className="utm">{"&utm_medium=social"}</span>
              <span data-k="p3" data-if="n=3|4|5|6" className="utm">{"&utm_campaign=chestnut"}</span>
            </div>
          </div>
          <div className="col">
            <div className="card " data-k="p1" data-if="n=1|2|3|4|5|6">
              <b>utm_source</b>
              {"　從哪裡來：line、ig、newsletter"}
            </div>
            <div className="card " data-k="p2" data-if="n=2|3|4|5|6">
              <b>utm_medium</b>
              {"　哪一種管道：social、email、cpc"}
            </div>
            <div className="card " data-k="p3" data-if="n=3|4|5|6">
              <b>utm_campaign</b>
              {"　哪一次活動：chestnut"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=att">
          {" "}
          <div className="ttl">小美買之前，碰過三次</div>
          <div className="col">
            <div className="card " data-k="ig">① IG 貼文</div>
            <div className="card " data-k="se">② 搜尋</div>
            <div className="card " data-k="nl">③ 電子報 → 預約</div>
            <div className="card " data-k="att">
              「功勞算給誰」的規則，叫
              <b>歸因</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">客人是從哪張傳單來的</div>
          <div className="col">
            <div className="card " data-k="e1">source：從哪裡來</div>
            <div className="card " data-k="e2">medium：哪一種管道</div>
            <div className="card " data-k="e3">campaign：哪一次活動</div>
            <div className="card " data-k="e4">歸因：功勞算給誰</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">電子報裡的連結，utm_medium 應該填什麼？</div>
          <div className="col">
            <div className="card " data-k="o0">email</div>
            <div className="card " data-k="o1">newsletter</div>
            <div className="card " data-k="o2">social</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="f=1" />
          <button data-set="hi=f1" />
          <button data-set="f=2" />
          <button data-set="f=3" />
          <button data-set="v=url" />
          <button data-set="hi=url" />
          <button data-set="n=1" />
          <button data-set="hi=p1" />
          <button data-set="n=2" />
          <button data-set="hi=p2" />
          <button data-set="n=3" />
          <button data-set="hi=p3" />
          <button data-set="v=att" />
          <button data-set="hi=ig" />
          <button data-set="hi=nl" />
          <button data-set="hi=att" />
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
