// fs23-1k-ga4:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "GA4 的三個詞"
export { css, js }

export default function Fs231kGa4() {
  return (
    <>
      {" "}
      <div className="page" data-v="ev" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=ev">一位訪客</button>
          <button type="button" data-set="v=rt">即時報表</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=ev">
          {" "}
          <div className="three">
            <div className="card st" data-k="cev">
              <div className="muted">事件</div>
              <div className="big" data-if="n=0">0</div>
              <div className="big" data-if="n=1">1</div>
              <div className="big" data-if="n=2">2</div>
              <div className="big" data-if="n=3">3</div>
              <div className="big" data-if="n=4|5">4</div>
              <div className="big" data-if="n=6">5</div>
            </div>
            <div className="card st" data-k="cse">
              <div className="muted">工作階段</div>
              <div className="big" data-if="n=0">0</div>
              <div className="big" data-if="n=1|2|3|4|5">1</div>
              <div className="big" data-if="n=6">2</div>
            </div>
            <div className="card st" data-k="cus">
              <div className="muted">使用者</div>
              <div className="big" data-if="n=0">0</div>
              <div className="big" data-if="n=1|2|3|4|5|6">1</div>
            </div>
          </div>
          <div className="sess" data-k="ss1" data-if="n=1|2|3|4|5|6">
            <div className="muted">工作階段 1</div>
            <div className="row" data-if="n=1|2|3|4|5|6">
              <span>
                <span className="muted">10:00</span>
                {" "}
                <span className="mono">page_view</span>
              </span>
              <span>打開首頁</span>
            </div>
            <div className="row" data-if="n=2|3|4|5|6">
              <span>
                <span className="muted">10:01</span>
                {" "}
                <span className="mono">scroll</span>
              </span>
              <span>捲到底</span>
            </div>
            <div className="row" data-if="n=3|4|5|6">
              <span>
                <span className="muted">10:02</span>
                {" "}
                <span className="mono">page_view</span>
              </span>
              <span>看菜單</span>
            </div>
            <div className="row" data-if="n=4|5|6">
              <span>
                <span className="muted">10:04</span>
                {" "}
                <span className="mono">add_to_cart</span>
              </span>
              <span>加入草莓蛋糕</span>
            </div>
          </div>
          <div className="muted gap" data-if="n=5|6">☕ 離開 40 分鐘（超過 30 分鐘沒動作）</div>
          <div className="sess" data-k="ss2" data-if="n=6">
            <div className="muted">工作階段 2</div>
            <div className="row" data-if="n=6">
              <span>
                <span className="muted">10:44</span>
                {" "}
                <span className="mono">page_view</span>
              </span>
              <span>回來看購物車</span>
            </div>
          </div>
          <div className="card" data-if="n=0">一位訪客走進小森烘焙的網站</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rt">
          {" "}
          <div className="ttl">即時報表</div>
          <div className="sub">過去 30 分鐘，誰在網站上</div>
          {" "}
          <div className="card" data-k="rt">
            <div className="muted">使用者</div>
            <div className="big">1 位</div>
          </div>
          {" "}
          <div className="row mt">
            <span>正在看的網頁</span>
            <span className="mono">/cart</span>
          </div>
          {" "}
          <div className="card mt" data-k="self">剛裝好 GA4：自己打開網站，幾秒鐘就會看到自己</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">由小到大的三層</div>
          {" "}
          <div className="col">
            <div className="card" data-k="a">
              <span className="tag">事件</span>
              {" 每一個動作記一筆：有名字、有時間"}
            </div>
            {" "}
            <div className="card" data-k="b">
              <span className="tag y">工作階段</span>
              {" 一次來訪，裡面有好幾個事件"}
            </div>
            {" "}
            <div className="card" data-k="c">
              <span className="tag g">使用者</span>
              {" 同一個瀏覽器，算同一位"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=cev" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=ss1" />
          <button data-set="n=5" />
          <button data-set="n=6" />
          <button data-set="hi=ss2" />
          <button data-set="hi=cus" />
          <button data-set="v=rt" />
          <button data-set="hi=rt" />
          <button data-set="hi=self" />
          <button data-set="v=end" />
          <button data-set="hi=b" />
          <button data-set="hi=c" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
