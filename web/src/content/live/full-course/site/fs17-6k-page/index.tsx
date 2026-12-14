// fs17-6k-page:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "電話簿要搬家"
export { css, js }

export default function Fs176kPage() {
  return (
    <>
      {" "}
      <div className="page" data-v="who" data-hi="none" data-s="0">
        {" "}
        <nav>
          <button type="button" data-set="v=who">誰保管</button>
          <button type="button" data-set="v=move">搬家</button>
          <button type="button" data-set="v=miss">少抄一筆</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=who">
          {" "}
          <div className="ttl">電話簿放在哪裡？</div>
          <div className="card s" data-k="root">.com 總名冊：xiaosen-bakery.com 的電話簿在 →</div>
          <div className="card big" data-if="s=0|1" data-k="old">網域商乙的 nameserver</div>
          <div className="card big" data-if="s=2|3" data-k="new">Cloudflare 的 nameserver</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=move">
          {" "}
          <div className="ttl">搬家三步驟</div>
          <div className="col t">
            <div className="card s" data-k="m1">① 在 Cloudflare 開新電話簿，每一筆抄過去</div>
            <div className="card s" data-k="m2">② 到網域商，把 nameserver 換成 Cloudflare 的兩個名字</div>
            <div className="card s" data-k="m3">③ 等過渡期（常常要一兩天）</div>
          </div>
          <div className="card s ok" data-k="same" style={{ marginTop: "6px" }}>兩本內容一樣，問到哪一本都對</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=miss">
          {" "}
          <div className="ttl">漏抄了 MX 呢？</div>
          <table>
            <tbody>
              <tr>
                <th>紀錄</th>
                <th>舊電話簿</th>
                <th>新電話簿</th>
              </tr>
              <tr>
                <td>A</td>
                <td>✓</td>
                <td>✓</td>
              </tr>
              <tr data-k="mx">
                <td>MX</td>
                <td>✓</td>
                <td>
                  <b>✗ 漏了</b>
                </td>
              </tr>
              <tr>
                <td>TXT</td>
                <td>✓</td>
                <td>✓</td>
              </tr>
            </tbody>
          </table>
          <div className="card s bad" data-k="lost" style={{ marginTop: "8px" }}>問到新電話簿的人，找不到收信的郵局，信寄丟</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">搬家的順序</div>
          <div className="col t">
            <div className="card" data-k="c">先抄</div>
            <div className="card" data-k="d">比對一致</div>
            <div className="card" data-k="n">才換 nameserver</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="hi=old" />
          <button data-set="hi=root" />
          <button data-set="hi=m1" />
          <button data-set="v=move" />
          <button data-set="s=2" />
          <button data-set="hi=m2" />
          <button data-set="hi=m3" />
          <button data-set="hi=same" />
          <button data-set="hi=mx" />
          <button data-set="v=miss" />
          <button data-set="hi=lost" />
          <button data-set="hi=d" />
          <button data-set="v=end" />
          <button data-set="hi=n" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
