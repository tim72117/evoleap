// lp26-map:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "部署到 Cloud Run"
export { css }

export default function Lp26Map() {
  return (
    <>
      {" "}
      <section id="s1">
        <h2>便當怎麼送上雲端</h2>
        <div className="flow">
          <div className="node ">
            <b>你的電腦</b>
            <span>映像檔在這裡</span>
          </div>
          <div className="arrow">
            docker push
            <i>→</i>
          </div>
          <div className="node ">
            <b>映像檔倉庫</b>
            <span>Artifact Registry</span>
          </div>
          <div className="arrow">
            部署
            <i>→</i>
          </div>
          <div className="node key">
            <b>Cloud Run</b>
            <span>幫你打開容器</span>
          </div>
          <div className="arrow">
            拿到網址
            <i>→</i>
          </div>
          <div className="node ok">
            <b>公開網址</b>
            <span>誰都打得開</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s2">
        <h2>沒人就關，有人才開</h2>
        <div className="list">
          <div className="node ">
            <b>沒人用</b>
            <span>0 個容器</span>
          </div>
          <div className="node ok">
            <b>客人來了</b>
            <span>打開 1 個</span>
          </div>
          <div className="node ok">
            <b>客人變多</b>
            <span>自動多開幾個</span>
          </div>
          <div className="node ">
            <b>人少了</b>
            <span>自動關掉</span>
          </div>
        </div>
      </section>
      {" "}
      <section id="s3">
        <h2>代價：冷啟動</h2>
        <div className="flow">
          <div className="node key">
            <b>第一位客人</b>
            <span>要等容器打開</span>
          </div>
          <div className="arrow">
            之後
            <i>→</i>
          </div>
          <div className="node ok">
            <b>下一位客人</b>
            <span>很快就好</span>
          </div>
        </div>
        <div className="note">想避開，可以保留一個容器，但它一直開著就一直計費</div>
      </section>
      {" "}
      <div className="tail" />
      {" "}
    </>
  )
}
