// fs13-3k-robot:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "會自己點網頁的機器人"
export { css, js }

export default function Fs133kRobot() {
  return (
    <>
      {" "}
      <div className="page" data-v="hand" data-hi="none" data-l="0" data-p="home" data-c="0" data-e="0">
        {"\n"}
        <nav>
          <button type="button" data-set="v=hand">平常怎麼測</button>
          <button type="button" data-set="v=run">一行一動作</button>
          <button type="button" data-set="v=proof">留下證據</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=hand">
          {"\n"}
          <div className="ttl">你平常怎麼確認結帳沒壞？</div>
          {"\n"}
          <div className="col">
            <div className="card" data-k="h1">打開網站 → 加入購物車 → 去結帳</div>
            <div className="card" data-k="h2">填 email → 送出 → 看到訂單完成</div>
            <div className="card" data-k="h3">
              <b>Playwright</b>
              ：打開真的瀏覽器，照程式一步步點、打字、檢查
            </div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=run">
          {"\n"}
          <div data-if="p=none" />
          <div className="code sm">
            <div data-k="l0">{"test('客人可以下單', async ({ page }) => {"}</div>
            <div data-if="l=1|2|3|4|5|6|7">
              <div data-k="l1">{"  await page.goto('/')"}</div>
            </div>
            <div data-if="l=2|3|4|5|6|7">
              <div data-k="l2">{"  await page.click('text=加入購物車')"}</div>
            </div>
            <div data-if="l=3|4|5|6|7">
              <div data-k="l3">{"  await page.click('text=去結帳')"}</div>
            </div>
            <div data-if="l=4|5|6|7">
              <div data-k="l4">{"  await page.fill('#email', 'test@example.com')"}</div>
            </div>
            <div data-if="l=5|6|7">
              <div data-k="l5">{"  await page.click('text=送出訂單')"}</div>
            </div>
            <div data-if="l=6|7">
              <div data-k="l6">{"  await expect(page.getByText('訂單完成')).toBeVisible()"}</div>
            </div>
            <div data-if="l=7">
              <div>{"})"}</div>
            </div>
          </div>
          <div style={{ marginTop: "8px" }}>
            <div data-if="p=home">
              <div className="card">
                {"手工皂　NT$ 280　"}
                <span className="muted">
                  {"🛒 "}
                  <div data-if="c=0">0</div>
                  <div data-if="c=1">1</div>
                </span>
                <div className="chips" style={{ margin: "6px 0 0" }}>
                  <button className="chip" data-set="c=1">加入購物車</button>
                  <button className="chip" data-set="p=pay">去結帳</button>
                </div>
              </div>
            </div>
            <div data-if="p=pay">
              <div className="card">
                <b>結帳</b>
                {"　手工皂 × 1　NT$ 280"}
                <div>
                  {"Email "}
                  <span className="mono">
                    <div data-if="e=0">______</div>
                    <div data-if="e=1">test@example.com</div>
                  </span>
                </div>
                <div className="chips" style={{ margin: "6px 0 0" }}>
                  <button className="chip" data-set="p=done">送出訂單</button>
                </div>
              </div>
            </div>
            <div data-if="p=done">
              <div className="ln ok" data-k="done">
                <b>✓ 訂單完成</b>
                {"　訂單編號 #A1024"}
              </div>
            </div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=proof">
          {"\n"}
          <div className="ttl">失敗時，它留下證據</div>
          {"\n"}
          <div className="col">
            <div className="card" data-k="shot">
              失敗那一刻自動
              <b>截圖、錄影</b>
              ，你和 AI 都能看它卡在哪
            </div>
            <div className="card" data-k="multi">可以同時在 Chrome、Safari、Firefox 跑</div>
            <div className="card" data-k="bg">也可以不開視窗，在背景安靜跑完</div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">測試怎麼讀</div>
          {"\n"}
          <div className="col">
            <div className="card" data-k="k1">一行一個動作</div>
            <div className="card" data-k="k2">
              <b className="mono">expect</b>
              {" 才是真正的檢查"}
            </div>
            <div className="card" data-k="k3">失敗會留下截圖</div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="v=hand" />
          <button data-set="hi=h2" />
          <button data-set="hi=h3" />
          <button data-set="v=run" />
          <button data-set="hi=l0" />
          <button data-set="l=1" />
          <button data-set="hi=l1" />
          <button data-set="l=2" />
          <button data-set="hi=l2" />
          <button data-set="c=1" />
          <button data-set="l=3" />
          <button data-set="hi=l3" />
          <button data-set="p=pay" />
          <button data-set="l=4" />
          <button data-set="hi=l4" />
          <button data-set="e=1" />
          <button data-set="l=5" />
          <button data-set="hi=l5" />
          <button data-set="p=done" />
          <button data-set="l=6" />
          <button data-set="l=7" />
          <button data-set="hi=l6" />
          <button data-set="hi=done" />
          <button data-set="v=proof" />
          <button data-set="hi=shot" />
          <button data-set="hi=multi" />
          <button data-set="hi=bg" />
          <button data-set="v=end" />
          <button data-set="hi=k2" />
          <button data-set="hi=k1" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
