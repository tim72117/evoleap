// fs12-3k-upload:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "上傳的路線"
export { css, js }

export default function Fs123kUpload() {
  return (
    <>
      {" "}
      <div className="page" data-v="where" data-hi="none" data-f1="0" data-f2="0" data-f3="0" data-f4="0" data-t="0">
        {" "}
        <nav>
          <button type="button" data-set="v=where">放哪裡</button>
          <button type="button" data-set="v=check">檢查站</button>
          <button type="button" data-set="v=thumb">縮圖</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=where">
          {" "}
          <div className="ttl">照片要放在哪裡？</div>
          {" "}
          <div className="col">
            <div className="card" data-k="web">
              <b>網站伺服器像櫃台</b>
              <div className="muted">雲端上會隨時重開、開好幾台，檔案留在上面會不見</div>
            </div>
            <div className="card" data-k="store">
              <b>雲端儲存像倉庫</b>
              <div className="muted">每個檔案有自己的網址，網站只要記下網址</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=check">
          {" "}
          <div className="ttl">上傳前檢查</div>
          {" "}
          <div className="card" data-k="gate">
            <b>大小 ≤ 10 MB</b>
            {"　"}
            <b>只收 jpg、png、webp</b>
          </div>
          {" "}
          <div className="chips" style={{ margin: "8px 0" }}>
            <button className="chip" data-set="f1=1">貓咪</button>
            <button className="chip" data-set="f2=1">婚禮</button>
            <button className="chip" data-set="f3=1">報價單</button>
            <button className="chip" data-set="f4=1">甜點</button>
          </div>
          {" "}
          <div className="col">
            <div className="card file" data-k="f1">
              <b>貓咪.jpg</b>
              {" "}
              <span className="muted">2.1 MB</span>
              <div data-if="f1=1">
                <div className="ok">✓ 存進雲端儲存</div>
              </div>
            </div>
            <div className="card file" data-k="f2">
              <b>婚禮.png</b>
              {" "}
              <span className="muted">18 MB</span>
              <div data-if="f2=1">
                <div className="no">✗ 檔案太大，上限 10 MB</div>
              </div>
            </div>
            <div className="card file" data-k="f3">
              <b>報價單.exe</b>
              {" "}
              <span className="muted">0.4 MB</span>
              <div data-if="f3=1">
                <div className="no">✗ 只收 jpg、png、webp</div>
              </div>
            </div>
            <div className="card file" data-k="f4">
              <b>甜點.webp</b>
              {" "}
              <span className="muted">0.9 MB</span>
              <div data-if="f4=1">
                <div className="ok">✓ 存進雲端儲存</div>
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=thumb">
          {" "}
          <div className="ttl">另存一份小圖</div>
          {" "}
          <div data-if="t=0">
            <div className="chips">
              <button className="chip" data-set="t=1">產生縮圖</button>
            </div>
          </div>
          {" "}
          <div data-if="t=1">
            <div className="grid">
              <div className="card" data-k="big">
                <b>原圖</b>
                <div className="big">2.1 MB</div>
                <div className="muted">點進去才載入</div>
              </div>
              <div className="card" data-k="small">
                <b>縮圖（寬 300px）</b>
                <div className="big">30 KB</div>
                <div className="muted">列表頁用</div>
              </div>
            </div>
            <div className="card big" data-k="cmp" style={{ marginTop: "8px" }}>列表頁快約 70 倍</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">交代 AI 四件事</div>
          {" "}
          <div className="col">
            <div className="card" data-k="d1">① 存在哪裡：雲端儲存</div>
            <div className="card" data-k="d2">② 收哪些格式</div>
            <div className="card" data-k="d3">③ 最大多大</div>
            <div className="card" data-k="d4">④ 要不要縮圖</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=where" />
          <button data-set="hi=web" />
          <button data-set="hi=store" />
          <button data-set="v=check" />
          <button data-set="hi=gate" />
          <button data-set="f1=1" />
          <button data-set="hi=f1" />
          <button data-set="hi=f2" />
          <button data-set="f2=1" />
          <button data-set="f3=1" />
          <button data-set="hi=f3" />
          <button data-set="f4=1" />
          <button data-set="hi=f4" />
          <button data-set="v=thumb" />
          <button data-set="t=1" />
          <button data-set="hi=cmp" />
          <button data-set="v=end" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
