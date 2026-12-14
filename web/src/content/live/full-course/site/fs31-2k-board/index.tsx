// fs31-2k-board:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "課程編排看板"
export { css, js }

export default function Fs312kBoard() {
  return (
    <>
      {" "}
      <div className="page" data-v="board" data-hi="none" data-src="no">
        {" "}
        <nav>
          <button type="button" data-set="v=board">看板</button>
          <button type="button" data-set="v=cmp">比一比</button>
          <button type="button" data-set="v=which">適合什麼</button>
        </nav>
        {" "}
        <section data-if="v=board">
          {" "}
          <div className="ttl">課程編排看板</div>
          <div className="sub">內部工具・只有你看</div>
          {" "}
          <table data-k="tb">
            <tbody>
              <tr>
                <th>課</th>
                <th>腳本</th>
                <th>語音</th>
                <th>檢查</th>
              </tr>
              <tr data-k="r1">
                <td>1.1</td>
                <td>有</td>
                <td>有</td>
                <td>通過</td>
              </tr>
              <tr data-k="r2">
                <td>1.2</td>
                <td>有</td>
                <td>
                  <b style={{ color: "#b73636" }}>缺</b>
                </td>
                <td>未跑</td>
              </tr>
              <tr data-k="r3">
                <td>1.3</td>
                <td>
                  <b style={{ color: "#b73636" }}>缺</b>
                </td>
                <td>
                  <b style={{ color: "#b73636" }}>缺</b>
                </td>
                <td>—</td>
              </tr>
              <tr data-k="r4">
                <td>2.1</td>
                <td>有</td>
                <td>有</td>
                <td>
                  <b style={{ color: "#b73636" }}>失敗 第 7 步</b>
                </td>
              </tr>
            </tbody>
          </table>
          {" "}
          <div className="card" data-k="src" data-if="src=yes" style={{ marginTop: "8px" }}>資料直接讀專案裡的檔案，不用手動更新</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cmp">
          {" "}
          <div className="ttl">對外的網站 vs 內部工具頁</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="both">
              <span className="tag ">都要</span>
              {" 資料正確、操作不出錯"}
            </div>
            {" "}
            <div className="card" data-k="out">
              <span className="tag r">對外</span>
              {" 配色、品牌、手機版都漂亮；照顧第一次來的客人"}
            </div>
            {" "}
            <div className="card" data-k="in">
              <span className="tag g">內部</span>
              {" 自己看得懂就好；今天做、今天就能用"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=which">
          {" "}
          <div className="ttl">每天要翻好幾處才拼得出答案的事</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="pain">「我每天都要打開三個檔案，才知道今天要做幾個蛋糕……」</div>
            {" "}
            <div className="card" data-k="ex">今天要取貨的訂單、沒回的留言、製作進度、雲端費用、壞掉的連結</div>
            {" "}
            <div className="card" data-k="safe">
              <span className="tag r">安全</span>
              {" 不要放公開網址；有客人資料的頁面要登入才看得到"}
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=board" />
          <button data-set="hi=tb" />
          <button data-set="hi=r1" />
          <button data-set="hi=r2" />
          <button data-set="hi=r3" />
          <button data-set="src=yes" />
          <button data-set="hi=src" />
          <button data-set="v=cmp" />
          <button data-set="hi=both" />
          <button data-set="hi=out" />
          <button data-set="hi=in" />
          <button data-set="v=which" />
          <button data-set="hi=pain" />
          <button data-set="hi=ex" />
          <button data-set="hi=safe" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
