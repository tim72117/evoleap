// fs31-1k-deploy:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "部署前要做的事"
export { css, js }

export default function Fs311kDeploy() {
  return (
    <>
      {" "}
      <div className="page" data-v="notes" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=notes">便條</button>
          <button type="button" data-set="v=cmp">手動和腳本</button>
          <button type="button" data-set="v=which">什麼時候寫</button>
        </nav>
        {" "}
        <section data-if="v=notes">
          {" "}
          <div className="ttl">部署前要做的事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-if="n=1|2|3|4|5|6">1 跑測試</div>
            {" "}
            <div className="card" data-if="n=2|3|4|5|6">2 檢查型別</div>
            {" "}
            <div className="card" data-k="env" data-if="n=3|4|5">3 確認 .env 設好</div>
            {" "}
            <div className="card" data-if="n=4|5|6">4 打包</div>
            {" "}
            <div className="card" data-if="n=5|6">5 看檔案大小</div>
            {" "}
            <div className="card" data-k="lost" data-if="n=6">
              <span className="tag r">掉了</span>
              {" 「確認 .env」：正式網站讀不到設定，整頁壞掉"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cmp">
          {" "}
          <div className="ttl">靠記性，還是寫成腳本</div>
          {" "}
          <div className="card" data-k="hand">
            <span className="tag r">每次手動</span>
            {" 看起來每步都簡單，"}
            <span data-if="n=2|3|4|5">但人會累、會趕、會分心</span>
          </div>
          {" "}
          <div className="card" data-k="script" style={{ marginTop: "8px" }} data-if="n=3|4|5">
            <span className="tag g">一個腳本</span>
            {" "}
            <span className="mono">scripts/predeploy.sh</span>
            <div className="muted">把指令照順序寫好、一次執行</div>
          </div>
          {" "}
          <div className="code" data-k="cmd" style={{ marginTop: "8px" }} data-if="n=4|5">
            {"$ npm run predeploy\n"}
            <span data-if="n=5">✓ 測試 ✓ 型別 ✓ .env ✓ 打包 ✓ 大小</span>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=which">
          {" "}
          <div className="ttl">重複三次，就寫成腳本</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="r3">第一次自己做，第二次留意，第三次交給腳本</div>
            {" "}
            <div className="card" data-k="ex">部署前檢查、建立固定格式的資料夾、縮小照片、匯出本月訂單</div>
            {" "}
            <div className="card" data-k="ai">腳本不用你自己寫：說清楚有哪幾步、失敗時怎麼辦，AI 寫好加進專案</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="n=4" />
          <button data-set="n=5" />
          <button data-set="n=6" />
          <button data-set="hi=lost" />
          <button data-set="v=cmp" />
          <button data-set="hi=hand" />
          <button data-set="hi=script" />
          <button data-set="hi=cmd" />
          <button data-set="v=which" />
          <button data-set="hi=r3" />
          <button data-set="hi=ex" />
          <button data-set="hi=ai" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
