// sw122-trace:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "每一項都有來源嗎"
export { css, js }

export default function Sw122Trace() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="head">
          {" "}
          <div className="ttl">每一項都有來源嗎？</div>
          {" "}
          <div className="tools">
            {" "}
            <button className="btn" id="link">連到需求</button>
            {" "}
            <button className="btn" id="orphan">找沒有來源的</button>
            {" "}
            <button className="btn" id="gap">找沒被涵蓋的</button>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div className="map" style={{ height: "492px" }}>
          {" "}
          <div className="side">
            <div className="sh">
              <span className="tag b">一定要有的需求</span>
            </div>
            <div className="rq" id="R1">
              <span className="id">R1</span>
              客人看到本週可預訂的品項
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R2">
              <span className="id">R2</span>
              選日期與時段（每時段最多 15 筆）
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R3">
              <span className="id">R3</span>
              生日蛋糕上限，後台可以改
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R4">
              <span className="id">R4</span>
              簡訊確認＋取貨前一天提醒
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R5">
              <span className="id">R5</span>
              店員用平板看、列印今日清單
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R6">
              <span className="id">R6</span>
              取貨前一天中午前可以取消
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
            <div className="rq" id="R7">
              <span className="id">R7</span>
              沒來取貨：第二次停用線上預訂
              <span className="flag">沒有工作項目涵蓋</span>
            </div>
          </div>
          {" "}
          <svg className="lines" viewBox="0 0 200 492" width="200" height="492" preserveAspectRatio="none">
            <path className="ln" data-w="W1" data-r="R1" d="M0 68 C 90 68, 110 68, 200 68" />
            <path className="ln" data-w="W2" data-r="R2" d="M0 124 C 90 124, 110 124, 200 124" />
            <path className="ln" data-w="W3" data-r="R3" d="M0 180 C 90 180, 110 180, 200 180" />
            <path className="ln" data-w="W4" data-r="R4" d="M0 236 C 90 236, 110 236, 200 236" />
            <path className="ln" data-w="W5" data-r="R4" d="M0 236 C 90 236, 110 292, 200 292" />
            <path className="ln" data-w="W6" data-r="R5" d="M0 292 C 90 292, 110 348, 200 348" />
            <path className="ln" data-w="W8" data-r="R7" d="M0 404 C 90 404, 110 460, 200 460" />
          </svg>
          {" "}
          <div className="side">
            <div className="sh">
              <span className="tag g">工作項目</span>
            </div>
            <button className="wi" id="W1" data-src="R1">
              <span className="id">W1</span>
              商品清單頁
              <span className="flag">沒有來源</span>
              <span className="from">← R1</span>
            </button>
            <button className="wi" id="W2" data-src="R2">
              <span className="id">W2</span>
              日期與時段選擇
              <span className="flag">沒有來源</span>
              <span className="from">← R2</span>
            </button>
            <button className="wi" id="W3" data-src="R3">
              <span className="id">W3</span>
              蛋糕上限設定
              <span className="flag">沒有來源</span>
              <span className="from">← R3</span>
            </button>
            <button className="wi" id="W4" data-src="R4">
              <span className="id">W4</span>
              訂單確認簡訊
              <span className="flag">沒有來源</span>
              <span className="from">← R4</span>
            </button>
            <button className="wi" id="W5" data-src="R4">
              <span className="id">W5</span>
              取貨前一天提醒簡訊
              <span className="flag">沒有來源</span>
              <span className="from">← R4</span>
            </button>
            <button className="wi" id="W6" data-src="R5">
              <span className="id">W6</span>
              今日取貨清單（平板、列印）
              <span className="flag">沒有來源</span>
              <span className="from">← R5</span>
            </button>
            <button className="wi" id="W7" data-src="">
              <span className="id">W7</span>
              會員登入與註冊
              <span className="flag">沒有來源</span>
              <span className="from">← ？</span>
            </button>
            <button className="wi" id="W8" data-src="R7">
              <span className="id">W8</span>
              沒來取貨紀錄
              <span className="flag">沒有來源</span>
              <span className="from">← R7</span>
            </button>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
