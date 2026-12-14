// fs5-4k-screens:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一個網頁，三種螢幕"
export { css, js }

export default function Fs54kScreens() {
  return (
    <>
      {" "}
      <div className="page" data-v="page" data-hi="none" data-w="desktop" data-bp="no">
        {" "}
        <nav>
          <button type="button" data-set="v=page">介紹頁</button>
          <button type="button" data-set="v=vp">viewport</button>
          <button type="button" data-set="v=bp">斷點</button>
          <button type="button" data-set="v=touch">觸控</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=page">
          {" "}
          <div className="chips wchips">
            <button className="chip" data-set="w=phone">手機</button>
            <button className="chip" data-set="w=tablet">平板</button>
            <button className="chip" data-set="w=desktop">桌機</button>
          </div>
          <div className="dev ">
            <div className="inner">
              <div className="nv">關於我　興趣　打招呼</div>
              <div className="ttl2">林小安</div>
              <div className="cs">
                <div>烘焙</div>
                <div>散步</div>
                <div>做網站</div>
              </div>
            </div>
          </div>
          {" "}
          <div className="muted" data-if="bp=no w=phone|tablet">寬度寫死 1000 px，右邊被切掉</div>
          {" "}
          <div className="muted" data-if="bp=yes">加好斷點：寬度到哪裡，就換一種排法</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=vp">
          {" "}
          <div className="ttl">viewport：照手機的寬度排</div>
          {" "}
          <div className="row">
            <div className="card" data-k="novp">
              <b>沒有設定</b>
              <div className="muted">手機假裝自己 980 寬，整頁縮小，字小到看不清</div>
            </div>
            <div className="card" data-k="vp">
              <b>有設定</b>
              <div className="muted">用手機真正的寬度排版，字是正常大小</div>
            </div>
          </div>
          {" "}
          <div className="code" style={{ marginTop: "8px" }}>{"<meta name=\"viewport\"\n  content=\"width=device-width, initial-scale=1\">"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=bp">
          {" "}
          <div className="ttl">斷點：換排法的那條線</div>
          {" "}
          <table>
            <tbody>
              <tr>
                <th>裝置</th>
                <th>寬度</th>
                <th>卡片</th>
              </tr>
              <tr data-k="p">
                <td>手機</td>
                <td>0–600</td>
                <td>一欄</td>
              </tr>
              <tr data-k="t">
                <td>平板</td>
                <td>601–900</td>
                <td>兩欄</td>
              </tr>
              <tr data-k="d">
                <td>桌機</td>
                <td>901 以上</td>
                <td>三欄</td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="code" data-k="media" style={{ marginTop: "8px" }}>{"@media (max-width: 600px) {\n  .cards { grid-template-columns: 1fr; }\n}"}</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=touch">
          {" "}
          <div className="ttl">手指比滑鼠粗</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="mouse">
              <b>滑鼠</b>
              ：游標很尖，小字點得到；移過去還能先看到提示
            </div>
            {" "}
            <div className="card" data-k="finger">
              <b>手指</b>
              ：指尖約 44 × 44 px，一次蓋住兩個連結；沒有「滑過」
            </div>
            {" "}
            <div className="card" data-k="fix">
              <b>改法</b>
              ：按鈕至少 44 px 高、彼此留空隙；重要資訊別藏在滑過才出現
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">三件事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="vp">
              <b>viewport</b>
              ：照手機真正的寬度排
            </div>
            {" "}
            <div className="card" data-k="bp">
              <b>斷點</b>
              ：寬度到哪裡換排法
            </div>
            {" "}
            <div className="card" data-k="touch">
              <b>觸控</b>
              ：按鈕夠大、不靠滑過
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="w=phone" />
          <button data-set="v=vp" />
          <button data-set="hi=novp" />
          <button data-set="hi=vp" />
          <button data-set="v=bp" />
          <button data-set="hi=media" />
          <button data-set="v=page" />
          <button data-set="bp=yes" />
          <button data-set="w=tablet" />
          <button data-set="w=desktop" />
          <button data-set="v=touch" />
          <button data-set="hi=mouse" />
          <button data-set="hi=finger" />
          <button data-set="hi=fix" />
          <button data-set="v=end" />
          <button data-set="hi=touch" />
          <button data-set="hi=bp" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
