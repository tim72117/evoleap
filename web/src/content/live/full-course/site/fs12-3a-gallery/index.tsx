// fs12-3a-gallery:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "商品照片後台"
export { css, js }

export default function Fs123aGallery() {
  return (
    <>
      {" "}
      <div className="page" data-v="list" data-hi="none">
        {" "}
        <section data-if="v=list">
          {" "}
          <div className="ttl">商品照片</div>
          <div className="card drop">
            拖曳照片到這裡，或選擇檔案
            <div className="muted">jpg、png、webp，每張最大 10 MB</div>
          </div>
          <div data-k="err">
            <div className="ln bad">✗ 婚禮.png：檔案太大（18 MB），上限 10 MB</div>
            <div className="ln bad">✗ 報價單.exe：只能上傳 jpg、png、webp</div>
          </div>
          <div className="pics" data-k="grid">
            <div className="card ph">
              <div className="pic">貓</div>
              <b>貓咪.jpg</b>
              <div className="muted">縮圖 31 KB · 原圖 2.1 MB</div>
            </div>
            <div className="card ph">
              <div className="pic">甜</div>
              <b>甜點.webp</b>
              <div className="muted">縮圖 18 KB · 原圖 0.9 MB</div>
            </div>
            <div className="card ph">
              <div className="pic">店</div>
              <b>店面.jpg</b>
              <div className="muted">縮圖 27 KB · 原圖 3.4 MB</div>
            </div>
            <div className="card ph">
              <div className="pic">手</div>
              <b>手工皂.png</b>
              <div className="muted">縮圖 22 KB · 原圖 1.6 MB</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=list" />
          <button data-set="hi=err" />
          <button data-set="hi=grid" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
