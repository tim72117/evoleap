// lw23-tokens:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "晴日瑜珈"
export { css, js }

export default function Lw23Tokens() {
  return (
    <>
      {" "}
      <div className="app" id="app" data-brand="blue">
        {" "}
        <div className="page" id="page">
          {" "}
          <header className="top" id="top">
            <div className="brand">晴日瑜珈</div>
            <nav className="nav">
              <a href="#">課表</a>
              <a href="#">老師</a>
              <a href="#">價目</a>
              <a href="#">交通</a>
            </nav>
          </header>
          {" "}
          <section className="intro">
            <h1 className="title">本週課表</h1>
            <p className="lead">一堂 60 分鐘，第一次上課可以免費試上。</p>
          </section>
          {" "}
          <div className="cards" id="cards">
            {" "}
            <div className="card" id="c1">
              {" "}
              <div className="pic p1" />
              {" "}
              <h2>晨間流動</h2>
              {" "}
              <p className="meta">週二 07:00 · 小晴老師</p>
              {" "}
              <p className="desc" id="desc1">
                適合剛起床、身體還有點僵硬的你。
                <span className="ratio" id="ratio1" />
              </p>
              {" "}
              <button className="btn">預約</button>
              {" "}
            </div>
            {" "}
            <div className="card" id="c2">
              {" "}
              <div className="pic p2" />
              {" "}
              <h2>伸展放鬆</h2>
              {" "}
              <p className="meta">週四 19:30 · 阿樹老師</p>
              {" "}
              <p className="desc">下班後的一小時，把肩頸慢慢打開。</p>
              {" "}
              <button className="btn">預約</button>
              {" "}
            </div>
            {" "}
            <div className="card" id="c3">
              {" "}
              <div className="pic p3" />
              {" "}
              <h2>核心力量</h2>
              {" "}
              <p className="meta">
                {"週六 10:00 · 小晴老師 "}
                <span className="danger">名額已滿</span>
              </p>
              {" "}
              <p className="desc">練出穩定的腹部與背部力量。</p>
              {" "}
              <button className="btn">候補</button>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <p className="note">
            取消請在上課前 4 小時，
            <span className="danger">逾時恕不退費</span>
            。
          </p>
          {" "}
        </div>
        {" "}
        <aside className="tokens" id="tokens">
          {" "}
          <div className="tk-title">
            {"設計變數 "}
            <small>全站共用的一組名字</small>
          </div>
          {" "}
          <div className="tk-group" id="tk-colors">
            {" "}
            <div className="tk-label">顏色</div>
            {" "}
            <div className="tk" id="tk-brand">
              <i className="sw sw-brand" />
              <code>--color-primary</code>
              <em>主色</em>
              <span className="val" id="v-brand">#2b6cb0</span>
            </div>
            {" "}
            <div className="tk" id="tk-text">
              <i className="sw sw-text" />
              <code>--color-text</code>
              <em>文字</em>
              <span className="val" id="v-text">#22303c</span>
            </div>
            {" "}
            <div className="tk" id="tk-muted">
              <i className="sw sw-muted" />
              <code>--color-muted</code>
              <em>次要文字</em>
              <span className="val" id="v-muted">#5b6672</span>
            </div>
            {" "}
            <div className="tk" id="tk-danger">
              <i className="sw sw-danger" />
              <code>--color-danger</code>
              <em>警示</em>
              <span className="val" id="v-danger">#c53030</span>
            </div>
            {" "}
            <div className="tk" id="tk-bg">
              <i className="sw sw-bg" />
              <code>--color-bg</code>
              <em>背景</em>
              <span className="val" id="v-bg">#ffffff</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="tk-group" id="tk-sizes">
            {" "}
            <div className="tk-label">字級</div>
            {" "}
            <div className="sz sz-l">
              <code>--size-title</code>
              <span>標題 24px</span>
            </div>
            {" "}
            <div className="sz sz-m">
              <code>--size-body</code>
              <span>內文 15px</span>
            </div>
            {" "}
            <div className="sz sz-s">
              <code>--size-small</code>
              <span>小字 13px</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="tk-group" id="tk-font">
            {" "}
            <div className="tk-label">字體</div>
            {" "}
            <div className="font-row">
              <code>--font</code>
              <span>黑體 Aa 永</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="bad" id="bad">
            <i className="sw sw-bad" />
            {"反例：淺灰字 #c4c4c4 在白底 "}
            <b>1.7 : 1</b>
            {" 太淡"}
          </div>
          {" "}
          <div className="controls" id="controls">
            {" "}
            <span className="ctl-label">主色</span>
            {" "}
            <button className="ctl" data-brand="blue">藍</button>
            {" "}
            <button className="ctl" data-brand="green">綠</button>
            {" "}
            <button className="ctl" data-brand="orange">橘</button>
            {" "}
            <button className="ctl wide" id="dark">深色模式</button>
            {" "}
            <button className="ctl wide" id="contrast">檢查對比</button>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#tokens" />
        <button data-hl="#tk-brand" />
        <button data-hl="#cards" />
        <button data-hl="#tk-sizes" />
        <button data-hl="#tk-colors" />
        <button data-hl="#bad" />
        <button data-hl="#desc1" />
        <button data-hl="#page" />
      </div>
      {" "}
    </>
  )
}
