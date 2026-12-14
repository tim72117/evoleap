// fs20-4k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "新版壞了，一鍵切回去"
export { css, js }

export default function Fs204kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="msg" data-hi="none" data-d="0" data-s="new">
        {" "}
        <nav>
          <button type="button" data-set="v=msg">週五晚上</button>
          <button type="button" data-set="v=rev">版本</button>
          <button type="button" data-set="v=flow">流量</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">想一想</button>
        </nav>
        {" "}
        <section data-if="v=msg">
          {" "}
          <div className="ttl">週五晚上，剛發了新版 v1.1.0</div>
          <div className="col t">
            <div className="card s" data-k="a">
              <b>客人 A</b>
              ：結帳按了沒反應耶？
            </div>
            <div className="card s" data-k="b">
              <b>客人 B</b>
              ：我也是，一直轉圈圈
            </div>
            <div className="card s" data-k="c">
              <b>客人 C</b>
              ：請問今天還能訂嗎？
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rev">
          {" "}
          <div className="ttl">每次部署都留一份</div>
          <div className="col t">
            <div className="card s" data-k="url">👥 客人 → 🔀 服務網址：決定流量去哪個版本</div>
            <div className="card s" data-k="r12">
              {"📦 "}
              <b>shop-00012</b>
              {"　v1.0.2　流量 100%"}
            </div>
            <div className="card s" data-k="r13" data-if="d=1">
              {"📦 "}
              <b>shop-00013</b>
              {"　v1.1.0　剛部署"}
            </div>
            <div className="card s" data-k="def">版本（revision）：一次部署＝一份完整、不會被改的版本</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=flow">
          {" "}
          <div className="ttl">流量：客人去哪一版</div>
          <div className="col t">
            <div className="col t" data-if="s=new">
              <div className="card s" data-k="r12">
                {"📦 "}
                <b>shop-00012</b>
                {"　v1.0.2　"}
                <span className="tag g">正常</span>
                <div className="big">流量 0%</div>
              </div>
              <div className="card s" data-k="r13">
                {"📦 "}
                <b>shop-00013</b>
                {"　v1.1.0"}
                <div className="big">流量 100%</div>
              </div>
            </div>
            <div className="col t" data-if="s=bad">
              <div className="card s" data-k="r12">
                {"📦 "}
                <b>shop-00012</b>
                {"　v1.0.2　"}
                <span className="tag g">正常</span>
                <div className="big">流量 0%</div>
              </div>
              <div className="card s bad" data-k="r13">
                {"📦 "}
                <b>shop-00013</b>
                {"　v1.1.0"}
                <div className="big">流量 100%　結帳錯誤 500</div>
              </div>
            </div>
            <div className="col t" data-if="s=back">
              <div className="card s ok" data-k="r12">
                {"📦 "}
                <b>shop-00012</b>
                {"　v1.0.2　"}
                <span className="tag g">正常</span>
                <div className="big">流量 100%</div>
              </div>
              <div className="card s" data-k="r13">
                {"📦 "}
                <b>shop-00013</b>
                {"　v1.1.0"}
                <div className="big">流量 0%　留著查原因</div>
              </div>
            </div>
            <div className="col t" data-if="s=c10">
              <div className="card s ok" data-k="r12">
                {"📦 "}
                <b>shop-00012</b>
                {"　v1.0.2　"}
                <span className="tag g">正常</span>
                <div className="big">流量 90%</div>
              </div>
              <div className="card s" data-k="r13">
                {"📦 "}
                <b>shop-00013</b>
                {"　v1.1.0"}
                <div className="big">流量 10%</div>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">先止血，再找原因</div>
          <div className="col t">
            <div className="card s" data-k="a">① 退版</div>
            <div className="card s" data-k="b">② 確認恢復</div>
            <div className="card s" data-k="c">③ 查紀錄</div>
            <div className="card s" data-k="d">④ 修好再發版</div>
            <div className="card s" data-k="e">⑤ 寫事故紀錄</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">退版時，切回哪一版？</div>
          <div className="col t">
            <div className="card s" data-k="x">一定是「上一個」嗎？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>切回「最後一個確定正常的版本」。看紀錄與錯誤率判斷</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=c" />
          <button data-set="hi=url" />
          <button data-set="v=rev" />
          <button data-set="hi=def" />
          <button data-set="hi=r12" />
          <button data-set="d=1" />
          <button data-set="hi=r13" />
          <button data-set="v=flow" />
          <button data-set="s=bad" />
          <button data-set="s=back" />
          <button data-set="s=c10" />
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
