// fs7-4k-modules:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "一個檔案一件事"
export { css, js }

export default function Fs74kModules() {
  return (
    <>
      {" "}
      <div className="page" data-v="big" data-hi="none" data-r="no">
        {"\n"}
        <nav>
          <button type="button" data-set="v=big">大檔案</button>
          <button type="button" data-set="v=split">模組</button>
          <button type="button" data-set="v=type">型別</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=big">
          {"\n"}
          <div className="ttl">什麼都做的 app.js</div>
          {"\n"}
          <div className="card mono" data-k="big">
            app.js（820 行）
            <br />
            商品資料
            <br />
            購物車加減
            <br />
            金額格式
            <br />
            畫面更新
            <br />
            商品資料又一份
            <br />
            …
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=split">
          {"\n"}
          <div className="grid" data-k="mods">
            {"\n"}
            <div className="card">
              <b className="mono">product.ts</b>
              <div className="muted">商品資料</div>
            </div>
            {"\n"}
            <div className="card">
              <b className="mono">cart.ts</b>
              <div className="muted">購物車</div>
            </div>
            {"\n"}
            <div className="card">
              <b className="mono">format.ts</b>
              <div className="muted">金額格式</div>
            </div>
            {"\n"}
            <div className="card">
              <b className="mono">ui.ts</b>
              <div className="muted">畫面</div>
            </div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=type">
          {"\n"}
          <div className="ttl">大家約好長什麼樣子</div>
          {"\n"}
          <div className="sub">src/types.ts</div>
          {"\n"}
          <div className="code" data-k="type">
            {"export type Product = {\n  name: string\n  "}
            <span data-if="r=no">price</span>
            <span data-if="r=yes|fix">unitPrice</span>
            {": number\n}"}
          </div>
          {"\n"}
          <div className="card" data-k="err" data-if="r=yes" style={{ marginTop: "8px" }}>
            型別檢查：3 個地方還在用 price
            <br />
            <span className="mono">cart.ts　format.ts　ui.ts</span>
          </div>
          {"\n"}
          <div className="card" data-k="ok" data-if="r=fix" style={{ marginTop: "8px" }}>✓ 型別檢查通過：0 個錯誤</div>
          {"\n"}
          <div className="chips" style={{ marginTop: "8px" }}>
            <button className="chip" data-set="r=yes">把 price 改名</button>
            <button className="chip" data-set="r=fix">跟著改好</button>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">切開的好處</div>
          {"\n"}
          <div className="col">
            {"\n  "}
            <div className="card" data-k="mod">
              <b>模組</b>
              ：一個檔案一件事
            </div>
            {"\n  "}
            <div className="card" data-k="if">
              <b>介面</b>
              ：模組之間的約定
            </div>
            {"\n  "}
            <div className="card" data-k="ty">
              <b>型別</b>
              ：把約定寫下來，讓工具檢查
            </div>
            {"\n  "}
            <div className="card" data-k="gain">AI 只要讀一個小檔案；改錯了型別檢查會抓；每個人知道去哪裡改</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="hi=big" />
          <button data-set="v=split" />
          <button data-set="hi=mods" />
          <button data-set="v=type" />
          <button data-set="hi=type" />
          <button data-set="r=yes" />
          <button data-set="hi=err" />
          <button data-set="r=fix" />
          <button data-set="hi=ok" />
          <button data-set="v=end" />
          <button data-set="hi=gain" />
          <button data-set="hi=mod" />
          <button data-set="hi=if" />
          <button data-set="hi=ty" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
