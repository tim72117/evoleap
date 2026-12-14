// fs13-2k-alarm:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩個偵煙器"
export { css, js }

export default function Fs132kAlarm() {
  return (
    <>
      {" "}
      <div className="page" data-v="alarm" data-hi="none" data-a="none" data-c="weak">
        {" "}
        <nav>
          <button type="button" data-set="v=alarm">偵煙器</button>
          <button type="button" data-set="v=code">測試</button>
          <button type="button" data-set="v=red">先看它紅</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=alarm">
          {" "}
          <div className="ttl">哪一個在保護你？</div>
          {" "}
          <div className="chips">
            <button className="chip" data-set="a=test">按 A 的測試鈕</button>
            <button className="chip" data-set="a=smoke">冒煙了</button>
            <button className="chip" data-set="a=open">打開 B 的蓋子</button>
          </div>
          {" "}
          <div className="grid two">
            <div className="card" data-k="A">
              <b>偵煙器 A</b>
              <div data-if="a=none">
                <div className="big">安安靜靜</div>
              </div>
              <div data-if="a=test|smoke|open">
                <div className="big ring">嗶嗶嗶！</div>
              </div>
            </div>
            <div className="card" data-k="B">
              <b>偵煙器 B</b>
              <div className="big">安安靜靜</div>
              <div data-if="a=open">
                <div className="ln bad">裡面沒有電池</div>
              </div>
            </div>
          </div>
          {" "}
          <div data-if="a=open">
            <div className="card" data-k="msg" style={{ marginTop: "8px" }}>「沒響過」分不出是「沒事」還是「壞了」</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=code">
          {" "}
          <div className="ttl">一個 AI 很容易寫出來的測試</div>
          {" "}
          <div className="sub">discount.test.js</div>
          {" "}
          <div data-if="c=weak">
            <div className="code">
              {"test('VIP 打九折', () => {\n  const total = discount(1000, 'VIP')\n  "}
              <span className="hl" data-k="weak">expect(total).toBeDefined()</span>
              {"\n})"}
            </div>
            <table style={{ marginTop: "8px" }}>
              <tbody>
                <tr>
                  <th>算出來是</th>
                  <td>900</td>
                  <td>1000</td>
                  <td>0</td>
                </tr>
                <tr>
                  <th>結果</th>
                  <td>通過</td>
                  <td>通過</td>
                  <td>通過</td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
          <div data-if="c=fix">
            <div className="code">
              <div>{"test('VIP 打九折', () => {"}</div>
              <div>{"  const total = discount(1000, 'VIP')"}</div>
              <div className="del">-  expect(total).toBeDefined()</div>
              <div className="add" data-k="fix">+  expect(total).toBe(900)</div>
              <div>{"})"}</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=red">
          {" "}
          <div className="ttl">先看它紅一次</div>
          {" "}
          <div className="col">
            <div className="card" data-k="r1">① 故意把程式改壞</div>
            <div className="card" data-k="r2">
              {"② 測試應該失敗 "}
              <span className="tag r">紅</span>
            </div>
            <div className="card" data-k="r3">
              {"③ 改回來 → 通過 "}
              <span className="tag g">綠</span>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">從不失敗的測試，證明不了什麼</div>
          {" "}
          <div className="col">
            <div className="card" data-k="k1">要檢查「一定要是多少」</div>
            <div className="card" data-k="k2">故意改壞，看它變紅</div>
            <div className="card" data-k="k3">再改回來，變綠</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=alarm" />
          <button data-set="a=test" />
          <button data-set="hi=A" />
          <button data-set="a=smoke" />
          <button data-set="hi=B" />
          <button data-set="a=open" />
          <button data-set="hi=msg" />
          <button data-set="v=code" />
          <button data-set="hi=weak" />
          <button data-set="c=fix" />
          <button data-set="hi=fix" />
          <button data-set="v=red" />
          <button data-set="hi=r2" />
          <button data-set="hi=r3" />
          <button data-set="v=end" />
          <button data-set="hi=k2" />
          <button data-set="hi=k1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
