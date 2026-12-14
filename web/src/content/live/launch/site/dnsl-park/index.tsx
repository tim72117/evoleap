// dnsl-park:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "此網域由網域商代管"
export { css }

export default function DnslPark() {
  return (
    <>
      {" "}
      <main>
        {" "}
        <p className="tag">PARKED DOMAIN</p>
        {" "}
        <h1>這個網域剛被買下</h1>
        {" "}
        <p className="msg">網站還沒有接上來。</p>
        {" "}
        <p className="host">xiaosen-bakery.example</p>
        {" "}
        <p className="small">此頁面由網域商放置，網域擁有者設定好網站後，這裡就會換掉。</p>
        {" "}
      </main>
      {" "}
    </>
  )
}
