// launch33-env-filled:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = ".env · bakery"
export { css }

export default function Launch33EnvFilled() {
  return (
    <>
      {" "}
      <div className="bar">~/projects/bakery</div>
      <div className="wrap">
        <h2>.env</h2>
        <pre>WEATHER_API_KEY=wx_live_••••••••3f9a</pre>
        <div className="note">這個檔案只留在你的電腦，Git 忽略它</div>
        <h2>.env.example</h2>
        <pre>WEATHER_API_KEY=</pre>
      </div>
      {" "}
    </>
  )
}
