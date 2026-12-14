// fs33-2k-keys:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "給 AI 哪幾把鑰匙"
export { css, js }

export default function Fs332kKeys() {
  return (
    <>
      {" "}
      <div className="page" data-v="least" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=least">最小權限</button>
          <button type="button" data-set="v=house">兩棟房子</button>
          <button type="button" data-set="v=env">設定檔</button>
        </nav>
        {" "}
        <section data-if="v=least">
          {" "}
          <div className="ttl">整理倉庫，要給幾把鑰匙？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="all">
              <span className="tag r">不要</span>
              {" 所有鑰匙，連保險箱的"}
            </div>
            {" "}
            <div className="card" data-k="some">
              <span className="tag g">給</span>
              {" 只給倉庫的鑰匙"}
            </div>
            {" "}
            <div className="card" data-k="name">最小權限：給剛好夠用的，多一把都不給</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=house">
          {" "}
          <div className="ttl">兩棟長得一樣的房子</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="test">
              {"🏠 "}
              <b>測試環境</b>
              ：樣品屋，假資料，弄壞了重建就好
            </div>
            {" "}
            <div className="card" data-k="prod">
              {"🏡 "}
              <b>正式環境</b>
              ：真的訂單、真的客人
            </div>
            {" "}
            <div className="card" data-k="k1" data-if="n=1|2|3">🔑 正式唯讀鑰匙：只能看，不能改</div>
            {" "}
            <div className="card" data-k="k2" data-if="n=2|3">🔑 測試鑰匙：可以隨便改</div>
            {" "}
            <div className="card" data-k="k3" data-if="n=3">🔒 正式寫入鑰匙：不給，只在你手上</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=env">
          {" "}
          <div className="ttl">鑰匙就是一行行連線資訊</div>
          {" "}
          <div className="code" data-k="dev">{"# .env.development（AI 日常用這份）\nDATABASE_URL=postgres://ai_reader:****@db…/bakery\nTEST_DATABASE_URL=postgres://dev:****@localhost/bakery_test"}</div>
          {" "}
          <div className="code" data-k="own" style={{ marginTop: "8px" }}>{"# .env.production（只在你手上，不放進專案）\nDATABASE_URL=postgres://owner:****@db…/bakery"}</div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=least" />
          <button data-set="hi=all" />
          <button data-set="hi=some" />
          <button data-set="hi=name" />
          <button data-set="v=house" />
          <button data-set="hi=test" />
          <button data-set="hi=prod" />
          <button data-set="n=1" />
          <button data-set="hi=k1" />
          <button data-set="n=2" />
          <button data-set="hi=k2" />
          <button data-set="n=3" />
          <button data-set="hi=k3" />
          <button data-set="v=env" />
          <button data-set="hi=dev" />
          <button data-set="hi=own" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
