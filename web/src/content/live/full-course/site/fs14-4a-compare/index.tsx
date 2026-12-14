// fs14-4a-compare:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "效能比較"
export { css, js }

export default function Fs144aCompare() {
  return (
    <>
      {" "}
      <div className="page" data-v="p" data-hi="none" data-a="0">
        {" "}
        <section data-if="v=p">
          {" "}
          <div className="ttl">首頁效能：改善前 vs 改善後</div>
          <div className="sub">手機、4G</div>
          <div className="two">
            <div data-k="before">
              <div className="card before">
                <b>改善前</b>
                <div className="num">38</div>
                <div className="muted">
                  最大內容出現
                  <br />
                  <b>6.2 秒</b>
                </div>
                <div className="muted">
                  整頁大小
                  <br />
                  <b>6.1 MB</b>
                </div>
                <div className="muted">
                  首頁大圖
                  <br />
                  <b>4.8 MB (jpg)</b>
                </div>
                <div className="muted">
                  字型
                  <br />
                  <b>3 種，620 KB</b>
                </div>
              </div>
            </div>
            <div data-k="after">
              <div data-if="a=1">
                <div className="card after">
                  <b>改善後</b>
                  <div className="num">94</div>
                  <div className="muted">
                    最大內容出現
                    <br />
                    <b>1.6 秒</b>
                  </div>
                  <div className="muted">
                    整頁大小
                    <br />
                    <b>0.9 MB</b>
                  </div>
                  <div className="muted">
                    首頁大圖
                    <br />
                    <b>180 KB (webp)</b>
                  </div>
                  <div className="muted">
                    字型
                    <br />
                    <b>1 種，90 KB</b>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="chips" data-if="a=0">
            <button className="chip" data-set="a=1">顯示改善後</button>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=before" />
          <button data-set="a=1" />
          <button data-set="hi=after" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
