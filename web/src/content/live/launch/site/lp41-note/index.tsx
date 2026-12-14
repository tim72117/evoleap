// lp41-note:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "店長的訊息"
export { css }

export default function Lp41Note() {
  return (
    <>
      {" "}
      <section id="s2">
        <h2>會影響選擇的條件</h2>
        <div className="list">
          <div className="node ">
            <b>你是誰</b>
            <span>台灣的個人工作室</span>
          </div>
          <div className="node ">
            <b>賣什麼</b>
            <span>實體麵包</span>
          </div>
          <div className="node ">
            <b>客人在哪</b>
            <span>台灣，收台幣</span>
          </div>
          <div className="node key">
            <b>怎麼收</b>
            <span>單筆付款＋每月訂閱</span>
          </div>
          <div className="node ">
            <b>發票</b>
            <span>付款後要開電子發票</span>
          </div>
          <div className="node ">
            <b>資料哪裡查</b>
            <span>各家現在的官網</span>
          </div>
        </div>
        <div className="note">不是每一家金流都支援定期扣款</div>
      </section>
      <div className="tail" />
      {" "}
    </>
  )
}
