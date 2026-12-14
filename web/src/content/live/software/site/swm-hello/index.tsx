// swm-hello:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "我的個人網頁"
export { css }

export default function SwmHello() {
  return (
    <>
      {" "}
      <main>
        <h1>你好！</h1>
        <p>很高興認識你。</p>
      </main>
      {" "}
    </>
  )
}
