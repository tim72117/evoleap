// fs9-3a-copy:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "複本資料庫"
export { css, js }

export default function Fs93aCopy() {
  return (
    <>
      {" "}
      <div className="page" data-v="db" data-hi="none" data-s="0">
        {" "}
        <section data-if="v=db">
          {" "}
          <div className="ttl">複本資料庫 bakery_copy</div>
          <div className="sub">members（120 筆，取其中 4 列看）</div>
          <div data-if="s=0">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>name</th>
                  <th>phone</th>
                </tr>
                <tr data-k="p12">
                  <td>12</td>
                  <td>王小姐</td>
                  <td>0912-111-222</td>
                </tr>
                <tr data-k="p37">
                  <td>37</td>
                  <td>陳先生</td>
                  <td>+886 933 444 555</td>
                </tr>
                <tr data-k="p52">
                  <td>52</td>
                  <td>林小姐</td>
                  <td>0955-123-456</td>
                </tr>
                <tr data-k="p88">
                  <td>88</td>
                  <td>張先生</td>
                  <td>+886-918-000-777</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="s=1">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>nickname</th>
                  <th>phone</th>
                </tr>
                <tr data-k="p12">
                  <td>12</td>
                  <td>王小姐</td>
                  <td>0912111222</td>
                </tr>
                <tr data-k="p37">
                  <td>37</td>
                  <td>陳先生</td>
                  <td>886933444555</td>
                </tr>
                <tr data-k="p52">
                  <td>52</td>
                  <td>林小姐</td>
                  <td>0955123456</td>
                </tr>
                <tr data-k="p88">
                  <td>88</td>
                  <td>張先生</td>
                  <td>886918000777</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-if="s=2">
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>nickname</th>
                  <th>phone</th>
                </tr>
                <tr data-k="p12">
                  <td>12</td>
                  <td>王小姐</td>
                  <td>0912111222</td>
                </tr>
                <tr data-k="p37">
                  <td>37</td>
                  <td>陳先生</td>
                  <td>0933444555</td>
                </tr>
                <tr data-k="p52">
                  <td>52</td>
                  <td>林小姐</td>
                  <td>0955123456</td>
                </tr>
                <tr data-k="p88">
                  <td>88</td>
                  <td>張先生</td>
                  <td>0918000777</td>
                </tr>
              </tbody>
            </table>
            <div className="line ok" data-k="ok" style={{ marginTop: "8px" }}>120 / 120 ✓</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=db" />
          <button data-set="hi=p37" />
          <button data-set="s=1" />
          <button data-set="s=2" />
          <button data-set="hi=ok" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
