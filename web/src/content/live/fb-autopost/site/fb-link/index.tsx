// fb-link:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "小安的點心教室"
export { css }

export default function FbLink() {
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
          <p className="text">新課上架：手作司康，一次學會三種口味 🎉</p>
          {" "}
          <a className="link">
            <div className="thumb">🥐</div>
            <div className="info">
              <small>xiaoan-bakery.example</small>
              <strong>手作司康：一次學會三種口味</strong>
              <span>線上課程，跟著做就會</span>
            </div>
          </a>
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
