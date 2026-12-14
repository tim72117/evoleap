// fs22-1k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "沒還原過的備份，不算備份"
export { css, js }

export default function Fs221kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="oops" data-hi="none" data-p="0" data-b="0" data-x="0">
        {" "}
        <nav>
          <button type="button" data-set="v=oops">出事</button>
          <button type="button" data-set="v=time">還原點</button>
          <button type="button" data-set="v=drill">演練</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=oops">
          {" "}
          <div className="ttl">下午兩點半</div>
          <div className="sub">店員小林在後台整理商品</div>
          <div className="col t">
            <div className="card s bad" data-k="a">😱 我想刪一個舊商品……結果整個商品表都不見了！</div>
            <div className="card s" data-k="b">我們有備份吧？有吧？</div>
            <div className="card s ok" data-k="c">能不能還原、還原到哪裡、要多久？</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=time">
          {" "}
          <div className="ttl">還原到哪個時間點？</div>
          <div className="col t">
            <div className="card s bad" data-k="boom">💥 14:32　商品表被刪除</div>
            <div className="card s" data-k="day">
              {"🔵 每日備份 03:00　"}
              <button className="chip" data-set="p=day">還原到這裡</button>
            </div>
            <div className="card s" data-k="pitr" data-if="b=1">
              {"時間點還原：最近 7 天任何一分鐘　"}
              <button className="chip" data-set="p=pitr">回到 14:31</button>
            </div>
            <div className="card s bad" data-k="res" data-if="p=day">
              <b>還原到 03:00</b>
              ：29 筆訂單、2 位新會員不見
              <br />
              失去約 11.5 小時的資料
            </div>
            <div className="card s ok" data-k="res" data-if="p=pitr">
              <b>還原到 14:31</b>
              ：只失去最後 1 分鐘的變更
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=drill">
          {" "}
          <div className="ttl">真的要用時，才發現……</div>
          <div className="col t">
            <div className="card s" data-k="bk">💾 備份檔：每天都有 ✓ → ↺ 還原</div>
            <div className="card s bad" data-k="p1" data-if="x=1|2|3">🔒 權限不夠，不能還原</div>
            <div className="card s bad" data-k="p2" data-if="x=2|3">🖼 備份少了圖片資料夾</div>
            <div className="card s bad" data-k="p3" data-if="x=3">⏳ 還原要花 3 小時</div>
            <div className="card s ok" data-k="copy">演練：還原到「複本」（另開一個新資料庫），不碰正式的那一個</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">備份 → 還原到複本 → 比對</div>
          <div className="col t">
            <div className="card s" data-k="a">能不能還原</div>
            <div className="card s" data-k="b">會少什麼</div>
            <div className="card s" data-k="c">要多久</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">哪些資料容易漏掉？</div>
          <div className="col t">
            <div className="card s" data-k="x">你只備份了資料庫</div>
            <div className="card s" data-k="y">還原後，哪一樣最可能不見？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>上傳的圖片：它常常不在資料庫裡，要另外備份</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=c" />
          <button data-set="hi=boom" />
          <button data-set="v=time" />
          <button data-set="hi=day" />
          <button data-set="p=day" />
          <button data-set="hi=res" />
          <button data-set="b=1" />
          <button data-set="hi=pitr" />
          <button data-set="p=pitr" />
          <button data-set="hi=bk" />
          <button data-set="v=drill" />
          <button data-set="x=1" />
          <button data-set="hi=p1" />
          <button data-set="x=2" />
          <button data-set="hi=p2" />
          <button data-set="x=3" />
          <button data-set="hi=p3" />
          <button data-set="hi=copy" />
          <button data-set="v=end" />
          <button data-set="v=q" />
          <button data-set="hi=ans" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
