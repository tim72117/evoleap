// fs28-5a-compare:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "兩次做法"
export { css, js }

export default function Fs285aCompare() {
  return (
    <>
      {" "}
      <div className="page" data-v="diff" data-hi="none">
        {" "}
        <section data-if="v=diff">
          {" "}
          <div className="ttl">直接做 vs 先讀文件</div>
          <div className="col">
            <div className="card bad" data-k="old">
              <b>直接做</b>
              <div className="mono">
                npm i -D tailwindcss postcss autoprefixer
                <br />
                npx tailwindcss init -p（已不存在）
                <br />
                tailwind.config.js（舊寫法）
              </div>
            </div>
            <div className="card good" data-k="new">
              <b>先讀文件</b>
              <div className="mono">
                npm i tailwindcss @tailwindcss/vite
                <br />
                vite.config.js 加 tailwindcss()
                <br />
                CSS 一行 @import "tailwindcss";
              </div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=diff" />
          <button data-set="hi=new" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
