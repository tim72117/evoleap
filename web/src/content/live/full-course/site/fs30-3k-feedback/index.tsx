// fs30-3k-feedback:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "把怪怪的改成修得動的話"
export { css, js }

export default function Fs303kFeedback() {
  return (
    <>
      {" "}
      <div className="page" data-v="far" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=far">越修越遠</button>
          <button type="button" data-set="v=rw">三個材料</button>
          <button type="button" data-set="v=how">證據怎麼給</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=far">
          {" "}
          <div className="ttl">越修越遠</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3|4">商品卡怪怪的，再改一下</div>
          {" "}
          <div className="msg" data-if="n=2|3|4">好的！圓角加大、陰影加深、標題改粗體。</div>
          {" "}
          <div className="msg me" data-if="n=3|4">不是這個，還是怪怪的</div>
          {" "}
          <div className="msg" data-k="blind" data-if="n=4">了解！整個版面改成三欄，也調了配色。</div>
          {" "}
          <div className="card" data-if="n=4">你在意的只是：手機上價格換行了</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=rw">
          {" "}
          <div className="ttl">改成 AI 修得動的話</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="m1">
              <div className="muted">「怪怪的，再改一下」</div>
              <span className="tag ">一次一件</span>
              {" 手機版商品卡的價格換行了，只修這個"}
            </div>
            {" "}
            <div className="card" data-k="m2">
              <div className="muted">「按了沒反應」</div>
              <span className="tag y">附上證據</span>
              {" 貼錯誤原文：cart.add is not a function（buy.js:14）"}
            </div>
            {" "}
            <div className="card" data-k="m3">
              <div className="muted">「排版不好看」</div>
              <span className="tag g">說出期待</span>
              {" （附截圖）希望按鈕都貼齊卡片底部"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=how">
          {" "}
          <div className="ttl">證據怎麼給 AI</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="h1">
              <b>截圖</b>
              ：直接拖進對話框，或貼上剪貼簿
            </div>
            {" "}
            <div className="card" data-k="h2">
              <b>錯誤原文</b>
              ：整段複製，不要只抄一半
            </div>
            {" "}
            <div className="card" data-k="h3">
              <b>期待</b>
              ：用「希望……」開頭，講看得到的結果
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">一次一件、附上證據、說出期待</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="e1">一次一件：不會順手改一堆，也看得出修好沒</div>
            {" "}
            <div className="card" data-k="e2">附上證據：截圖、錯誤原文</div>
            {" "}
            <div className="card" data-k="e3">三輪還修不好？請它停下來整理已知和未知</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="hi=blind" />
          <button data-set="v=rw" />
          <button data-set="hi=m1" />
          <button data-set="hi=m2" />
          <button data-set="hi=m3" />
          <button data-set="v=how" />
          <button data-set="hi=h1" />
          <button data-set="hi=h2" />
          <button data-set="hi=h3" />
          <button data-set="v=end" />
          <button data-set="hi=e3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
