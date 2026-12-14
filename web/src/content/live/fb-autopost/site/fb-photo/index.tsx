// fb-photo:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小安的點心教室"
export { css }

export default function FbPhoto() {
  return (
    <>
      {" "}
      <div className="cover" />
      {" "}
      <header className="head">
        <div className="avatar">🧁</div>
        <div>
          <h2>小安的點心教室</h2>
          <p>粉絲專頁 · 1,280 人追蹤</p>
        </div>
      </header>
      {" "}
      <main>
        {" "}
        <div className="tabs">
          <span className="on">貼文</span>
          <span>排程中的貼文</span>
        </div>
        {" "}
        <article className="post new" id="post">
          {" "}
          <div className="meta">
            <b>小安的點心教室</b>
            {" · 剛剛"}
          </div>
          {" "}
          <p className="text">司康出爐！這是課程裡的第一種口味：原味奶油司康</p>
          {" "}
          <img className="photo" alt="剛出爐的司康" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 300'%3E%3Crect width='800' height='300' fill='%23f6e2c8'/%3E%3Ctext x='400' y='200' font-size='150' text-anchor='middle'%3E%F0%9F%A5%90%F0%9F%A7%88%3C/text%3E%3C/svg%3E" />
          {" "}
        </article>
        {" "}
        <article className="post old">
          {" "}
          <div className="meta">
            <b>小安的點心教室</b>
            {" · 10 分鐘前"}
          </div>
          {" "}
          <p className="text">新課上架：手作司康，一次學會三種口味 🎉</p>
          {" "}
        </article>
        {" "}
        <article className="post old">
          {" "}
          <div className="meta">
            <b>小安的點心教室</b>
            {" · 3 天前"}
          </div>
          {" "}
          <p className="text">週末試做了抹茶戚風，下週開放預購！</p>
          {" "}
        </article>
        {" "}
      </main>
      {" "}
    </>
  )
}
