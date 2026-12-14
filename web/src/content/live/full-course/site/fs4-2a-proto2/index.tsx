// fs4-2a-proto2:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "草圖 · 小森預訂"
export { css, js }

export default function Fs42aProto2() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-s="home" data-q="1">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="muted">線框草圖 v2 · 可以點</div>
          {" "}
          <div className="wf" data-if="s=home">
            <b>首頁</b>
            <div className="box">小森烘焙</div>
            <div className="box big2">╳ 今日麵包照片</div>
            <button className="wb wide" data-set="s=menu">開始預訂</button>
          </div>
          {" "}
          <div className="wf" data-if="s=menu">
            <b>選麵包</b>
            <div className="r">
              可頌　NT$55
              <button className="wb" data-set="s=confirm">＋ 加入</button>
            </div>
            <div className="r">
              吐司　NT$80
              <button className="wb" data-set="s=confirm">＋ 加入</button>
            </div>
            <div className="r">
              肉桂捲　NT$65
              <button className="wb" data-set="s=confirm">＋ 加入</button>
            </div>
          </div>
          {" "}
          <div className="wf" data-if="s=confirm" data-k="s3">
            <b>確認與取貨時間</b>
            <div>
              <button className="wb" data-set="s=menu">‹ 改品項</button>
            </div>
            <div className="box">
              {"可頌　"}
              <span className="wb">－</span>
              <b data-if="q=1">{"　1　"}</b>
              <b data-if="q=2">{"　2　"}</b>
              <b data-if="q=3">{"　3　"}</b>
              <b data-if="q=4">{"　4　"}</b>
              <button className="wb" data-set="q=2" data-if="q=1">＋</button>
              <button className="wb" data-set="q=3" data-if="q=2">＋</button>
              <button className="wb" data-set="q=4" data-if="q=3">＋</button>
              <span className="wb" data-if="q=4">＋</span>
            </div>
            <div className="box">取貨時間：［ 11/15 上午 ▾ ］</div>
            <button className="wb wide" data-set="s=done">送出預訂</button>
          </div>
          {" "}
          <div className="wf" data-if="s=done" data-k="s4">
            <b>完成</b>
            <div className="box big2">
              ✓ 預訂成功
              <br />
              編號 A-1024
            </div>
            <button className="wb wide" data-set="s=home">回首頁</button>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="s=menu" />
          <button data-set="s=confirm" />
          <button data-set="q=2" />
          <button data-set="q=3" />
          <button data-set="q=4" />
          <button data-set="s=done" />
          <button data-set="s=home" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
