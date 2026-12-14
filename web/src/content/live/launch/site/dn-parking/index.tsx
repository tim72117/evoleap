// dn-parking:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "此網域由網域商代管"
export { css }

export default function DnParking() {
  return (
    <>
      {" "}
      <main>
        {" "}
        <p className="tag">示範網域商</p>
        {" "}
        <h1>xiaosen-bakery.example</h1>
        {" "}
        <p className="msg">此網域由網域商代管。</p>
        {" "}
        <p className="sub">網域已經註冊，但還沒有接上網站。</p>
        {" "}
        <p className="ad">想要自己的網站？瀏覽我們的方案</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
