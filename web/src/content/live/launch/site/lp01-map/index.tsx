// lp01-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "你的網站在哪裡"
export { css }

export default function Lp01Map() {
  return (
    <>
      {" "}
      <section id="s2">
        <h2>localhost＝「這台電腦自己」</h2>
        <div className="flow">
          <div className="node ok">
            <b>你的電腦</b>
            <span>localhost 找到你的網站</span>
          </div>
          <div className="arrow">
            不是同一台
            <i>→</i>
          </div>
          <div className="node bad">
            <b>阿哲的手機</b>
            <span>localhost 找到他自己的手機</span>
          </div>
        </div>
        <div className="note">阿哲的手機裡，沒有你的網站</div>
      </section>
      {" "}
      <section id="s3">
        <h2>5173 是門號</h2>
        <div className="list">
          <div className="node ">
            <b>5173</b>
            <span>你的網站</span>
          </div>
          <div className="node ">
            <b>3000</b>
            <span>同一台電腦的另一個網站</span>
          </div>
        </div>
        <div className="note">同一台電腦可以同時開好幾個網站，用門號分開</div>
      </section>
      {" "}
      <section id="s4">
        <h2>現在的網站，只有你看得到</h2>
        <div className="flow">
          <div className="node ">
            <b>終端機關掉</b>
            <span>或按 Ctrl 加 C</span>
          </div>
          <div className="arrow">
            網站停了
            <i>→</i>
          </div>
          <div className="node bad">
            <b>誰都打不開</b>
            <span>連你自己也是</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s5">
        <h2>上線之後的網址</h2>
        <div className="note">https://www.example.com</div>
        <div className="flow">
          <div className="node ">
            <b>阿哲的手機</b>
            <span>輸入網址</span>
          </div>
          <div className="arrow">
            查網址
            <i>→</i>
          </div>
          <div className="node key">
            <b>伺服器</b>
            <span>24 小時開著、連著網路的電腦</span>
          </div>
          <div className="arrow">
            送回網頁
            <i>→</i>
          </div>
          <div className="node ok">
            <b>看到小森烘焙</b>
            <span>誰打開都一樣</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s6">
        <h2>伺服器也關機的話</h2>
        <div className="flow">
          <div className="node ">
            <b>阿哲的手機</b>
            <span>輸入網址</span>
          </div>
          <div className="arrow">
            找得到地址
            <i>→</i>
          </div>
          <div className="node bad">
            <b>伺服器</b>
            <span>關機了</span>
          </div>
          <div className="arrow">
            沒有回應
            <i>→</i>
          </div>
          <div className="node bad">
            <b>打不開</b>
            <span>和關掉終端機一樣</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s7">
        <h2>哪個網址能傳給朋友</h2>
        <div className="list">
          <div className="node bad">
            <b>http://localhost:5173</b>
            <span>只有你自己的電腦打得開</span>
          </div>
          <div className="node ok">
            <b>https://www.example.com</b>
            <span>伺服器上的網址，大家都打得開</span>
          </div>
        </div>
      </section>
      {" "}
      <div className="tail" />
      {" "}
    </>
  )
}
