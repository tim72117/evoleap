// fs4-2a-proto1:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "草圖 · 小森預訂"
export { css, js }

export default function Fs42aProto1() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-s="home" data-q="1">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="muted">線框草圖 v1 · 可以點</div>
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
            <div />
            <div className="box">可頌 × 1</div>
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
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="s=menu" />
          <button data-set="s=confirm" />
          <button data-set="hi=s3" />
          <button data-set="s=done" />
          <button data-set="hi=s4" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
