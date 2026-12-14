// fs20-3k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "版號的三個數字"
export { css, js }

export default function Fs203kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="guess" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=guess">猜一猜</button>
          <button type="button" data-set="v=nums">三個數字</button>
          <button type="button" data-set="v=bump">發版</button>
          <button type="button" data-set="v=end">重點</button>
          <button type="button" data-set="v=q">考考你</button>
        </nav>
        {" "}
        <section data-if="v=guess">
          {" "}
          <div className="ttl">差在哪？</div>
          <div className="col t">
            <div className="card s" data-k="a">
              {"套件從 "}
              <b>1.4.2</b>
              {" 更新到 "}
              <b>1.4.3</b>
            </div>
            <div className="card s" data-k="b">
              {"套件從 "}
              <b>1.4.2</b>
              {" 更新到 "}
              <b>2.0.0</b>
            </div>
            <div className="card s ok" data-k="rule">語意化版號：看哪個數字變了，就知道改了多大</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=nums">
          {" "}
          <div className="ttl">版號有三個數字</div>
          <div style={{ display: "flex", gap: "6px" }}>
            <div className="card s" data-k="M" style={{ textAlign: "center", flex: "1" }}>
              <div className="big">1</div>
            </div>
            <div className="card s" data-k="m" style={{ textAlign: "center", flex: "1" }}>
              <div className="big">4</div>
            </div>
            <div className="card s" data-k="p" style={{ textAlign: "center", flex: "1" }}>
              <div className="big">2</div>
            </div>
          </div>
          <div className="col t" style={{ marginTop: "8px" }}>
            <div className="card s" data-k="M">
              左：
              <b>主版號</b>
              ：有不相容的改變
            </div>
            <div className="card s" data-k="m">
              中：
              <b>次版號</b>
              ：加了新功能，舊的照樣能用
            </div>
            <div className="card s" data-k="p">
              右：
              <b>修訂號</b>
              ：修好錯誤，用法完全不變
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bump">
          {" "}
          <div data-if="n=0">
            <div style={{ display: "flex", gap: "6px" }}>
              <div className="card s" data-k="M" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">1</div>
              </div>
              <div className="card s" data-k="m" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">4</div>
              </div>
              <div className="card s" data-k="p" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">2</div>
              </div>
            </div>
          </div>
          <div data-if="n=1">
            <div style={{ display: "flex", gap: "6px" }}>
              <div className="card s" data-k="M" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">1</div>
              </div>
              <div className="card s" data-k="m" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">4</div>
              </div>
              <div className="card s" data-k="p" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">3</div>
              </div>
            </div>
          </div>
          <div data-if="n=2">
            <div style={{ display: "flex", gap: "6px" }}>
              <div className="card s" data-k="M" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">1</div>
              </div>
              <div className="card s" data-k="m" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">5</div>
              </div>
              <div className="card s" data-k="p" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">0</div>
              </div>
            </div>
          </div>
          <div data-if="n=3">
            <div style={{ display: "flex", gap: "6px" }}>
              <div className="card s" data-k="M" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">2</div>
              </div>
              <div className="card s" data-k="m" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">0</div>
              </div>
              <div className="card s" data-k="p" style={{ textAlign: "center", flex: "1" }}>
                <div className="big">0</div>
              </div>
            </div>
          </div>
          <div className="muted" style={{ margin: "8px 0 4px" }}>CHANGELOG.md</div>
          <div className="col t" data-k="log">
            <div className="card s bad" data-k="e3" data-if="n=3">
              <b>2.0.0</b>
              {"　⚠ 破壞性變更：訂單網址改格式，舊連結失效，請重新收藏"}
            </div>
            <div className="card s" data-k="e2" data-if="n=2|3">
              <b>1.5.0</b>
              {"　新增：宅配選項"}
            </div>
            <div className="card s" data-k="e1" data-if="n=1|2|3">
              <b>1.4.3</b>
              {"　修正：結帳金額算錯"}
            </div>
            <div className="card s" data-k="e0">
              <b>1.4.2</b>
              {"　修正：營業時間顯示錯誤"}
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">看版號，就知道要多小心</div>
          <div className="col t">
            <div className="card s" data-k="a">
              <b>修訂號</b>
              跳：放心
            </div>
            <div className="card s" data-k="b">
              <b>次版號</b>
              跳：多了東西
            </div>
            <div className="card s" data-k="c">
              <b>主版號</b>
              跳：先讀 CHANGELOG
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=q">
          {" "}
          <div className="ttl">現在是 2.0.0</div>
          <div className="col t">
            <div className="card s" data-k="x">這次改了：首頁的錯字</div>
            <div className="card s" data-k="y">新增一個「常見問題」頁</div>
            <div className="card s" data-k="z">下一版是幾號？</div>
          </div>
          <div className="card s ok rv" data-k="ans" style={{ marginTop: "8px" }}>2.1.0。有新功能就跳次版號，修訂號歸零；錯字一起寫進這版 CHANGELOG</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=a" />
          <button data-set="hi=b" />
          <button data-set="hi=rule" />
          <button data-set="v=nums" />
          <button data-set="hi=p" />
          <button data-set="hi=m" />
          <button data-set="hi=M" />
          <button data-set="n=1" />
          <button data-set="v=bump" />
          <button data-set="hi=log" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=e3" />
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
