// swen-hello:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "practice"
export { css }

export default function SwenHello() {
  return (
    <>
      {" "}
      <div className="win">
        <header>
          <b>practice</b>
        </header>
        <section>
          <ul>
            <li className="sel">
              <span className="ico file" />
              hello.txt
            </li>
          </ul>
        </section>
      </div>
      {" "}
    </>
  )
}
