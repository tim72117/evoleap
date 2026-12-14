// web14-attr:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森甜點"
export { css, js }

export default function Web14Attr() {
  return (
    <>
      {" "}
      <div className="page" data-a="bare" data-nav="home" data-img="cake" data-alt="no" data-sr="none" data-hl="none" data-hover="no">
        {" "}
        <div className="pane" id="pane">
          {" "}
          <div className="home">
            {" "}
            <div className="shop">小森甜點</div>
            {" "}
            <div className="photo" id="photo">
              {" "}
              <div className="pic cake">
                <span className="plate" />
                <span className="slice" />
                <span className="berry" />
              </div>
              {" "}
              <div className="pic tart">
                <span className="plate" />
                <span className="tbase" />
                <span className="fruit f1" />
                <span className="fruit f2" />
                <span className="fruit f3" />
              </div>
              {" "}
              <div className="broken" id="broken">
                <span className="bicon" />
                <span className="balt">草莓鮮奶油蛋糕，切成一片</span>
              </div>
              {" "}
            </div>
            {" "}
            <p className="desc">今日甜點・每天下午兩點出爐</p>
            {" "}
            <a className="lnk" id="lnk">店家位置 →</a>
            {" "}
          </div>
          {" "}
          <div className="map same" id="map-same">
            {" "}
            <div className="m-bar">maps.example/xiaosen</div>
            {" "}
            <div className="m-body">
              <span className="road r1" />
              <span className="road r2" />
              <span className="pin" />
              <span className="m-name">小森甜點</span>
            </div>
            {" "}
            <p className="m-note">原本的網頁被換掉了，要按「上一頁」才回得去</p>
            {" "}
          </div>
          {" "}
          <div className="newtab" id="newtab">
            {" "}
            <div className="t-strip">
              <span className="t">小森甜點</span>
              <span className="t on">地圖（新分頁）</span>
            </div>
            {" "}
            <div className="m-body">
              <span className="road r1" />
              <span className="road r2" />
              <span className="pin" />
              <span className="m-name">小森甜點</span>
            </div>
            {" "}
          </div>
          {" "}
          <div className="status" id="status">https://maps.example/xiaosen</div>
          {" "}
          <div className="sr" id="sr">
            <span className="spk" />
            <span className="sr-no">「圖片，IMG_4823.jpg」</span>
            <span className="sr-yes">「圖片，草莓鮮奶油蛋糕，切成一片」</span>
          </div>
          {" "}
        </div>
        {" "}
        <div className="code" id="code">
          {" "}
          <div className="c-title">HTML</div>
          {" "}
          <div className="line" id="line-a">
            <span className="tg">{"<a"}</span>
            <span className="at at-href" id="at-href">
              {" "}
              <span className="an">href</span>
              =
              <span className="av">"https://maps.example/xiaosen"</span>
            </span>
            <span className="at at-target" id="at-target">
              {" "}
              <span className="an">target</span>
              =
              <span className="av">"_blank"</span>
            </span>
            <span className="tg">{">"}</span>
            店家位置 →
            <span className="tg">{"</a>"}</span>
          </div>
          {" "}
          <div className="line" id="line-img">
            <span className="tg">{"<img"}</span>
            <span className="at at-src" id="at-src">
              {" "}
              <span className="an">src</span>
              =
              <span className="av">
                <span className="v-cake">"cake.jpg"</span>
                <span className="v-tart">"tart.jpg"</span>
              </span>
            </span>
            <span className="at at-alt" id="at-alt">
              {" "}
              <span className="an">alt</span>
              =
              <span className="av">"草莓鮮奶油蛋糕，切成一片"</span>
            </span>
            <span className="tg">{">"}</span>
          </div>
          {" "}
          <div className="legend" id="legend">
            {" "}
            <div className="lg">
              <span className="an">屬性名稱</span>
              =
              <span className="av">"值"</span>
            </div>
            {" "}
            <div className="lg-note">寫在開頭標籤裡，補充這個元素的細節</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
      <div hidden>
        {" "}
        <button data-set="a=href hl=href" />
        {" "}
        <button data-set="hover=yes" />
        {" "}
        <button data-set="hover=no" />
        {" "}
        <button data-set="nav=same hover=no" />
        {" "}
        <button data-set="nav=home" />
        {" "}
        <button data-set="a=blank hl=target" />
        {" "}
        <button data-set="nav=new hover=no" />
        {" "}
        <button data-set="hl=src" />
        {" "}
        <button data-set="img=tart hl=src" />
        {" "}
        <button data-set="img=cake hl=none" />
        {" "}
        <button data-set="img=broken" />
        {" "}
        <button data-set="sr=noalt" />
        {" "}
        <button data-set="alt=yes hl=alt sr=none" />
        {" "}
        <button data-set="sr=alt" />
        {" "}
        <button data-set="img=cake sr=none hl=none" />
        {" "}
        <button data-set="sr=none" />
        {" "}
        <button data-set="hl=href" />
        {" "}
        <button data-set="hl=target" />
        {" "}
        <button data-set="hl=alt" />
        {" "}
        <button data-set="hl=none" />
        {" "}
      </div>
      {" "}
    </>
  )
}
