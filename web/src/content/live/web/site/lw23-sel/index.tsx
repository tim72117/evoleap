// lw23-sel:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森選物｜週末特價"
export { css, js }

export default function Lw23Sel() {
  return (
    <>
      {" "}
      <div className="page" data-sel="p" data-apply="yes">
        {" "}
        <div className="rule" id="rule">
          {" "}
          <span className="r-k">CSS 樣式規則</span>
          {" "}
          <code>
            <span className="s" id="s-sel">
              <span className="t-p">p</span>
              <span className="t-price">.price</span>
              <span className="t-sale">.sale</span>
              <span className="t-id">#buy-3</span>
              <span className="t-none">選擇器</span>
            </span>
            {" { "}
            <span className="decl" id="decl">color: red;</span>
            {" }"}
          </code>
          {" "}
          <span className="count">
            <span className="c-p">選中 9 個</span>
            <span className="c-price">選中 6 個</span>
            <span className="c-sale">選中 2 個</span>
            <span className="c-id">選中 1 個</span>
          </span>
          {" "}
        </div>
        {" "}
        <div className="lw-bar">
          <button type="button" data-set="sel=p apply=yes">p</button>
          <button type="button" data-set="sel=price apply=yes">.price</button>
          <button type="button" data-set="sel=sale apply=yes">.sale</button>
          <button type="button" data-set="sel=id apply=yes">#buy-3</button>
          <button type="button" data-set="sel=none apply=no">清掉紅色</button>
        </div>
        {" "}
        <div className="body">
          {" "}
          <div className="shop">
            {" "}
            <p className="intro hit-p">週末兩天，限定商品特價中！</p>
            {" "}
            <div className="grid">
              {" "}
              <div className="card">
                <div className="pic a" />
                <h3>柴燒馬克杯</h3>
                <p className="price hit-p hit-price">NT$ 680</p>
                <button id="buy-1">加入購物車</button>
              </div>
              {" "}
              <div className="card">
                <div className="pic b" />
                <h3>粗陶小盤</h3>
                <p className="price hit-p hit-price">NT$ 420</p>
                <button id="buy-2">加入購物車</button>
              </div>
              {" "}
              <div className="card on-sale">
                <span className="badge">特價</span>
                <div className="pic c" />
                <h3>手捏茶杯</h3>
                <p className="price sale hit-p hit-price hit-sale">NT$ 390</p>
                <button id="buy-3" className="hit-id">加入購物車</button>
              </div>
              {" "}
              <div className="card">
                <div className="pic d" />
                <h3>木紋湯匙</h3>
                <p className="price hit-p hit-price">NT$ 180</p>
                <button id="buy-4">加入購物車</button>
              </div>
              {" "}
              <div className="card on-sale">
                <span className="badge">特價</span>
                <div className="pic e" />
                <h3>麻布杯墊</h3>
                <p className="price sale hit-p hit-price hit-sale">NT$ 99</p>
                <button id="buy-5">加入購物車</button>
              </div>
              {" "}
              <div className="card">
                <div className="pic f" />
                <h3>玻璃水壺</h3>
                <p className="price hit-p hit-price">NT$ 850</p>
                <button id="buy-6">加入購物車</button>
              </div>
              {" "}
            </div>
            {" "}
            <p className="note hit-p">運費滿 NT$ 1,000 免運</p>
            {" "}
            <p className="note hit-p">有問題歡迎來信詢問</p>
            {" "}
          </div>
          {" "}
          <div className="peek" id="peek">
            {" "}
            <div className="pk-t">第三張卡片的 HTML</div>
            {" "}
            <pre>
              <span className="k">{"<div"}</span>
              {" "}
              <span className="a">class</span>
              =
              <span className="v">"card"</span>
              <span className="k">{">"}</span>
              {"\n  "}
              <span className="k">{"<h3>"}</span>
              手捏茶杯
              <span className="k">{"</h3>"}</span>
              {"\n  "}
              <span className="k">
                {"<"}
                <span className="m-p">p</span>
              </span>
              {" "}
              <span className="a">class</span>
              =
              <span className="v">
                "
                <span className="m-price">price</span>
                {" "}
                <span className="m-sale">sale</span>
                "
              </span>
              <span className="k">{">"}</span>
              {"\n    NT$ 390\n  "}
              <span className="k">{"</p>"}</span>
              {"\n  "}
              <span className="k">{"<button"}</span>
              {" "}
              <span className="a">id</span>
              =
              <span className="v">
                "
                <span className="m-id">buy-3</span>
                "
              </span>
              <span className="k">{">"}</span>
              {"\n    加入購物車\n  "}
              <span className="k">{"</button>"}</span>
              {"\n"}
              <span className="k">{"</div>"}</span>
            </pre>
            {" "}
            <div className="pk-legend">
              <span className="m-x">p</span>
              {" 標籤名稱　"}
              <span className="m-x">.price</span>
              {" class　"}
              <span className="m-x">#buy-3</span>
              {" id"}
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
      <div hidden>
        {" "}
        <button data-set="apply=no" />
        {" "}
        <button data-set="sel=none apply=no" />
        {" "}
        <button data-set="sel=p" />
        {" "}
        <button data-set="sel=price" />
        {" "}
        <button data-set="sel=id" />
        {" "}
        <button data-set="sel=sale" />
        {" "}
        <button data-set="sel=p apply=yes" />
        {" "}
        <button data-set="sel=price apply=yes" />
        {" "}
        <button data-set="sel=sale apply=yes" />
        {" "}
        <button data-set="sel=id apply=yes" />
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#rule" />
        <button data-hl="#peek" />
      </div>
      {" "}
    </>
  )
}
