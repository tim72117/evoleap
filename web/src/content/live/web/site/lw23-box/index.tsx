// lw23-box:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "盒模型"
export { css, js }

export default function Lw23Box() {
  return (
    <>
      {" "}
      <div className="page" data-pad="0" data-bor="0" data-mar="0" data-layer="all" data-show="off">
        {" "}
        <div className="shelf" id="shelf">
          {" "}
          <div className="row" id="row">
            {" "}
            <div className="card" id="card1">
              <div className="inner">
                <div className="pic p1" />
                <b>柴燒馬克杯</b>
                <span>NT$ 680</span>
              </div>
            </div>
            {" "}
            <div className="card" id="card2">
              <div className="inner">
                <div className="pic p2" />
                <b>粗陶小盤</b>
                <span>NT$ 420</span>
              </div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="size" id="size">
            {"盒子寬度 = 內容 200 + 內距 "}
            <i className="v-pad" />
            {"×2 + 邊框 "}
            <i className="v-bor" />
            {"×2 = "}
            <b className="v-total" />
          </div>
          {" "}
        </div>
        {" "}
        <div className="side">
          {" "}
          <div className="model" id="model">
            {" "}
            <div className="ly l-margin" id="l-margin">
              <span className="lb">
                {"外距 margin "}
                <i className="v-mar" />
              </span>
              {" "}
              <div className="ly l-border" id="l-border">
                <span className="lb">
                  {"邊框 border "}
                  <i className="v-bor" />
                </span>
                {" "}
                <div className="ly l-padding" id="l-padding">
                  <span className="lb">
                    {"內距 padding "}
                    <i className="v-pad" />
                  </span>
                  {" "}
                  <div className="ly l-content" id="l-content">內容 content</div>
                  {" "}
                </div>
                {" "}
              </div>
              {" "}
            </div>
            {" "}
          </div>
          {" "}
          <div className="ctrl" id="ctrl">
            {" "}
            <div className="cr">
              <span>內距</span>
              <button id="pad-down" data-inc="pad-1">−</button>
              <button id="pad-up" data-inc="pad+1">＋</button>
            </div>
            {" "}
            <div className="cr">
              <span>邊框</span>
              <button id="bor-down" data-inc="bor-1">−</button>
              <button id="bor-up" data-inc="bor+1">＋</button>
            </div>
            {" "}
            <div className="cr">
              <span>外距</span>
              <button id="mar-down" data-inc="mar-1">−</button>
              <button id="mar-up" data-inc="mar+1">＋</button>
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
        <button data-set="layer=content show=on" />
        {" "}
        <button data-set="layer=padding" />
        {" "}
        <button data-set="layer=border" />
        {" "}
        <button data-set="layer=margin" />
        {" "}
        <button data-set="layer=all" />
        {" "}
        <button data-set="pad=0 bor=0 mar=0" />
        {" "}
        <button data-set="pad=0 bor=0 mar=0 show=on layer=all" />
        {" "}
        <button data-set="pad=2 bor=0 mar=0" />
        {" "}
        <button data-set="pad=0 bor=1 mar=0" />
        {" "}
        <button data-set="pad=0 bor=0 mar=2" />
        {" "}
        <button data-set="pad=2 bor=0 mar=2" />
        {" "}
        <button data-set="show=off" />
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#model" />
        <button data-hl="#row" />
        <button data-hl="#size" />
      </div>
      {" "}
    </>
  )
}
