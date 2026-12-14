// fs1-5a-file:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "CLAUDE.md"
export { css, js }

export default function Fs15aFile() {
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
            <div data-if="n=0" className="muted">（還沒有這個檔案）</div>
            {" "}
            <div data-if="n=1|2|3">
              <div data-k="intro">
                # 小森烘焙網站
                <br />
                麵包店的預訂網站，客人多半用手機。
              </div>
              {" "}
              <div data-k="cmd">
                ## 常用指令
                <br />
                - npm run dev：本機預覽
                <br />
                - npm test：跑測試
              </div>
              {" "}
              <div data-k="rule">
                ## 慣例
                <br />
                - 回覆用繁體中文
                <span data-if="n=3">
                  <br />
                  - 改完一定要跑 npm test，失敗要修好才算完成
                </span>
              </div>
              {" "}
              <div data-k="ban" data-if="n=2|3">
                ## 禁止
                <br />
                - 不要修改 .env（裡面是密鑰）
              </div>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="hi=rule" />
          <button data-set="n=2" />
          <button data-set="hi=ban" />
          <button data-set="hi=cmd" />
          <button data-set="n=3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
