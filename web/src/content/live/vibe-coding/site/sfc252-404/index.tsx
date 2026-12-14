// sfc252-404:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "找不到這一頁｜小森烘焙"
export { css }

export default function Sfc252404() {
  return (
    <>
      {" "}
      <header>
        <b>小森烘焙</b>
      </header>
      {" "}
      <main>
        {" "}
        <p className="code">404</p>
        {" "}
        <h1>找不到這一頁</h1>
        {" "}
        <p>網址可能打錯了，或這個商品已經下架。</p>
        {" "}
        <a className="btn" href="#top">回首頁</a>
        {" "}
        <h2>熱門商品</h2>
        {" "}
        <ul>
          <li>
            奶油可頌
            <span>NT$65</span>
          </li>
          <li>
            海鹽捲
            <span>NT$45</span>
          </li>
          <li>
            肉桂捲
            <span>NT$70</span>
          </li>
        </ul>
        {" "}
      </main>
    </>
  )
}
