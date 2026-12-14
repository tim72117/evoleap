// fs1-5k-file:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "CLAUDE.md"
export { css, js }

export default function Fs15kFile() {
  return (
    <>
      {" "}
      <div className="page" data-v="md" data-hi="none" data-n="0">
        {" "}
        <section data-if="v=md">
          {" "}
          <div className="sub">bakery / CLAUDE.md</div>
          {" "}
          <div className="card mono file">
            {" "}
            <div data-if="n=0" className="muted">（空白檔案）</div>
            {" "}
            <div data-if="n=1|2|3" data-k="p1">
              # 小森烘焙網站
              <br />
              手作麵包店的預訂網站，客人多半用手機。
            </div>
            {" "}
            <div data-if="n=2|3" data-k="p2">
              ## 慣例
              <br />
              - 回覆一律用繁體中文
              <br />
              - 改完要跑 npm test，通過才算完成
            </div>
            {" "}
            <div data-if="n=3" data-k="p3">
              ## 禁止
              <br />
              - 不要修改 .env（裡面是密鑰）
              <br />
              - 不要直接推到 main
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=0" />
          <button data-set="n=1" />
          <button data-set="hi=p1" />
          <button data-set="n=2" />
          <button data-set="hi=p2" />
          <button data-set="n=3" />
          <button data-set="hi=p3" />
          <button data-set="hi=none" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
