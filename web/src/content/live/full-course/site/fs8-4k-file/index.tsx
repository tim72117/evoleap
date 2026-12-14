// fs8-4k-file:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "bakery 專案"
export { css, js }

export default function Fs84kFile() {
  return (
    <>
      {" "}
      <div className="page" data-v="server" data-hi="none" data-c="old">
        {" "}
        <nav>
          <button type="button" data-set="v=server">server.js</button>
          <button type="button" data-set="v=env">.env</button>
          <button type="button" data-set="v=ignore">.gitignore</button>
          <button type="button" data-set="v=example">.env.example</button>
        </nav>
        {" "}
        <section data-if="v=server">
          {" "}
          <div className="ttl">server.js</div>
          <div data-if="c=old">
            <div className="code" data-k="old">
              <div>const KEY = 'wx_live_9f3a…'</div>
              <div>const DB = 'postgres://admin:pass@db.example/bakery'</div>
            </div>
            <div className="muted">寫死的寫法</div>
          </div>
          <div data-if="c=new">
            <div className="code" data-k="new">
              <div>const KEY = process.env.WEATHER_API_KEY</div>
              <div>const DB = process.env.DATABASE_URL</div>
            </div>
            <div className="muted">讀環境變數</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=env">
          {" "}
          <div className="ttl">.env</div>
          <div className="sub">本機的值</div>
          <div className="code" data-k="env">
            <div>WEATHER_API_KEY=wx_test_…</div>
            <div>DATABASE_URL=postgres://localhost/bakery_dev</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=ignore">
          {" "}
          <div className="ttl">.gitignore</div>
          <div className="sub">寫在這裡的檔案不會被上傳</div>
          <div className="code" data-k="ig">
            <div>node_modules</div>
            <div>.env</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=example">
          {" "}
          <div className="ttl">.env.example</div>
          <div className="sub">只有名稱、沒有值，可以上傳</div>
          <div className="code" data-k="ex">
            <div>WEATHER_API_KEY=</div>
            <div>DATABASE_URL=</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=server" />
          <button data-set="hi=old" />
          <button data-set="c=new" />
          <button data-set="hi=new" />
          <button data-set="v=env" />
          <button data-set="hi=env" />
          <button data-set="v=ignore" />
          <button data-set="hi=ig" />
          <button data-set="v=example" />
          <button data-set="hi=ex" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
