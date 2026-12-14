// l14-lapsed:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "這個網域已經是別人的了"
export { css }

export default function L14Lapsed() {
  return (
    <>
      {" "}
      <main>
        {" "}
        <p className="tag">網域停放頁</p>
        {" "}
        <h1>meiling-flower.example</h1>
        {" "}
        <p className="msg">這個網域現在由其他人持有，正在出售中。</p>
        {" "}
        <p className="note">（示範畫面：美玲的花店網址沒有續約，被別人買走之後，客人打開看到的就是這樣的頁面。）</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
