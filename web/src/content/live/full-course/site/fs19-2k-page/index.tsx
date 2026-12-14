// fs19-2k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "客人來了才開張"
export { css, js }

export default function Fs192kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="truck" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=truck">餐車</button>
          <button type="button" data-set="v=cold">冷啟動</button>
          <button type="button" data-set="v=region">地區</button>
          <button type="button" data-set="v=mem">記憶體</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=truck">
          {" "}
          <div className="ttl">客人來了才開張</div>
          <div className="card big" style={{ textAlign: "center" }} data-k="n">
            <span data-if="n=0">
              （沒有人）
              <br />
              執行個體：0
            </span>
            <span data-if="n=1">
              🙂
              <br />
              🍱
            </span>
            <span data-if="n=3">
              🙂🙂🙂🙂🙂
              <br />
              🍱 🍱 🍱
            </span>
          </div>
          <div className="card s" data-k="sl" style={{ marginTop: "8px" }}>無伺服器：不用你管伺服器，不是沒有伺服器</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cold">
          {" "}
          <div className="ttl">冷啟動</div>
          <div className="col t">
            <div className="card s" data-k="c">打開容器、啟動程式：約 2.4 秒</div>
            <div className="card s" data-k="w">已經開著：0.1 秒</div>
            <div className="card s" data-k="min">最少保留 1 個：不冷啟動，但一直付錢</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=region">
          {" "}
          <div className="ttl">地區：機房在哪</div>
          <div className="col t">
            <div className="card " data-k="tw">
              {"客人在台灣 → "}
              <b>asia-east1</b>
            </div>
            <div className="card s" data-k="db">資料庫也要放在同一個地區</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=mem">
          {" "}
          <div className="ttl">記憶體：工作桌大小</div>
          <table>
            <tbody>
              <tr>
                <th>大小</th>
                <th>適合</th>
              </tr>
              <tr>
                <td>256 MiB</td>
                <td>很省，大請求可能不夠</td>
              </tr>
              <tr data-k="m">
                <td>512 MiB ✓</td>
                <td>小店網站通常夠用</td>
              </tr>
              <tr>
                <td>2 GiB</td>
                <td>大量資料才需要，每秒較貴</td>
              </tr>
            </tbody>
          </table>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">沒人就關、有人才開</div>
          <div className="col t">
            <div className="card " data-k="r">部署時選好地區和記憶體</div>
            <div className="card " data-k="c">接受偶爾的冷啟動</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=n" />
          <button data-set="hi=sl" />
          <button data-set="n=1" />
          <button data-set="n=3" />
          <button data-set="hi=c" />
          <button data-set="v=cold" />
          <button data-set="hi=min" />
          <button data-set="hi=tw" />
          <button data-set="v=region" />
          <button data-set="hi=db" />
          <button data-set="hi=m" />
          <button data-set="v=mem" />
          <button data-set="hi=r" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
