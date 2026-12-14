// lp42-env:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "bakery/.env"
export { css }

export default function Lp42Env() {
  return (
    <>
      {" "}
      <div className="bar">bakery / .env</div>
      <div className="code">
        <div className="ln">
          <b>WEATHER_API_KEY</b>
          =
          <span>wx_live_••••3f9a</span>
        </div>
        <div className="ln">
          <b>PAY_PUBLIC_KEY</b>
          =
          <input id="pub" type="text" />
        </div>
        <div className="ln">
          <b>PAY_SECRET_KEY</b>
          =
          <input id="sec" type="text" />
        </div>
        <p className="hint">.env 在 .gitignore 裡，不會推上 GitHub。</p>
      </div>
      {" "}
    </>
  )
}
