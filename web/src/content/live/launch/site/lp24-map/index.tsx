// lp24-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "先設預算警示"
export { css }

export default function Lp24Map() {
  return (
    <>
      {" "}
      <section id="s2">
        <h2>費用像水錶一樣往上跑</h2>
        <div className="flow">
          <div className="node ">
            <b>服務</b>
            <span>開著就可能計費</span>
          </div>
          <div className="arrow">
            用量累積
            <i>→</i>
          </div>
          <div className="node key">
            <b>本月費用</b>
            <span>用多少，算多少</span>
          </div>
          <div className="arrow">
            到門檻
            <i>→</i>
          </div>
          <div className="node ">
            <b>通知信</b>
            <span>寄給你</span>
          </div>
          <div className="node ">
            <b>你</b>
            <span>看帳單、做決定</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s3">
        <h2>警示：幾成時通知你</h2>
        <div className="list">
          <div className="node ">
            <b>50%</b>
            <span>已經花一半</span>
          </div>
          <div className="node key">
            <b>90%</b>
            <span>快到了</span>
          </div>
          <div className="node bad">
            <b>100%</b>
            <span>到預算了</span>
          </div>
          <div className="node ">
            <b>通知</b>
            <span>寄到帳單管理員信箱</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s4">
        <h2>超過預算之後</h2>
        <div className="flow">
          <div className="node ">
            <b>超過 100%</b>
            <span>收到通知</span>
          </div>
          <div className="arrow">
            然後呢
            <i>→</i>
          </div>
          <div className="node bad">
            <b>服務照跑</b>
            <span>照樣計費</span>
          </div>
        </div>
        <div className="note">預算只通知，不會自動停掉服務</div>
      </section>
      {" "}
      <section id="s5">
        <h2>這個信箱，你真的會看嗎？</h2>
        <div className="note">通知寄到帳單管理員的信箱；不常看，就換成常看的</div>
      </section>
      {" "}
      <section id="s6">
        <h2>看不懂的帳單</h2>
        <div className="note">截圖帳單，請 AI 解釋每一項、哪一項是忘了關的</div>
        <p>截圖前，先遮住帳單帳戶編號和付款資訊。要不要關，你決定。</p>
      </section>
      {" "}
      <div className="tail" />
      {" "}
    </>
  )
}
