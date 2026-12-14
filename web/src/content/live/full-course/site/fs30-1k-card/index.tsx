// fs30-1k-card:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一張好的任務卡"
export { css, js }

export default function Fs301kCard() {
  return (
    <>
      {" "}
      <div className="page" data-v="lunch" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=lunch">買午餐</button>
          <button type="button" data-set="v=card">任務卡</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=lunch">
          {" "}
          <div className="ttl">請同事阿哲買午餐</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3|4">幫我買午餐，謝啦</div>
          {" "}
          <div className="msg" data-k="bucket" data-if="n=2|3|4">阿哲：好！買了炸雞桶，一起吃</div>
          {" "}
          <div className="msg me" data-if="n=3|4">呃……我在減肥，而且只剩 10 分鐘就要開會</div>
          {" "}
          <div className="msg me" data-k="clear" data-if="n=4">下次：排骨便當，不要炸的，100 元內，12 點前放我桌上</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=card">
          {" "}
          <div className="ttl">一張任務卡，三格</div>
          {" "}
          <div className="sub">任務：在首頁加上營業時間</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="g">
              <span className="tag ">目標</span>
              {" 「關於我們」下面加營業時間（週二到週日 9–18，週一公休）"}
            </div>
            {" "}
            <div className="card" data-k="c">
              <span className="tag y">限制</span>
              {" 只改 index.html、style.css；配色和其他區塊不動"}
            </div>
            {" "}
            <div className="card" data-k="d">
              <span className="tag g">完成條件</span>
              {" 手機一行一天不換行；npm test 通過；截圖給我"}
            </div>
            {" "}
          </div>
          {" "}
          <div className="card" data-k="why" style={{ marginTop: "8px" }}>少一格，AI 就在那一格自己猜</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">兩種寫法</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="one">
              <span className="tag r">一句話</span>
              {" 首頁加營業時間"}
            </div>
            {" "}
            <div className="card" data-k="three">
              <span className="tag g">三格</span>
              {" 目標、限制、完成條件"}
            </div>
            {" "}
            <div className="card" data-k="time">多花三十秒寫，省下來回修改的半小時</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=bucket" />
          <button data-set="n=4" />
          <button data-set="hi=clear" />
          <button data-set="v=card" />
          <button data-set="hi=g" />
          <button data-set="hi=c" />
          <button data-set="hi=d" />
          <button data-set="hi=why" />
          <button data-set="v=end" />
          <button data-set="hi=time" />
          <button data-set="hi=three" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
