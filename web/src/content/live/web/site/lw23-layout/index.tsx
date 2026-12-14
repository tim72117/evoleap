// lw23-layout:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "排版練習"
export { css, js }

export default function Lw23Layout() {
  return (
    <>
      {" "}
      <div className="page" data-scene="cards" data-lay="block">
        {" "}
        <div className="top">
          {" "}
          <div className="goal" id="goal">
            {" "}
            <span className="g-k">目標</span>
            {" "}
            <span className="g-nav">
              <span className="gn-logo" />
              <span className="gn-sp" />
              <span className="gn-l" />
              <span className="gn-l" />
              <span className="gn-l" />
            </span>
            {" "}
            <span className="g-album">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            {" "}
            <span className="g-txt g-t-nav">Logo 在左、選單在右，排成一排</span>
            {" "}
            <span className="g-txt g-t-album">照片排成三欄，一列一列對齊</span>
            {" "}
          </div>
          {" "}
          <code className="css" id="css">
            {" "}
            <span className="c c-block">/* 沒有設定排版：一個接一個往下排 */</span>
            {" "}
            <span className="c c-row">display: flex;</span>
            {" "}
            <span className="c c-between">
              display: flex;
              <br />
              justify-content: space-between;
            </span>
            {" "}
            <span className="c c-center">
              display: flex;
              <br />
              justify-content: center;
              <br />
              align-items: center;
            </span>
            {" "}
            <span className="c c-gap">
              display: flex;
              <br />
              justify-content: center;
              <br />
              align-items: center;
              <br />
              gap: 24px;
            </span>
            {" "}
            <span className="c c-grid2">
              display: grid;
              <br />
              grid-template-columns: 1fr 1fr;
              <br />
              gap: 16px;
            </span>
            {" "}
            <span className="c c-grid3">
              display: grid;
              <br />
              grid-template-columns: 1fr 1fr 1fr;
              <br />
              gap: 16px;
            </span>
            {" "}
            <span className="c c-auto">
              display: grid;
              <br />
              grid-template-columns:
              <br />
              {"　repeat(auto-fill, minmax(220px, 1fr));"}
            </span>
            {" "}
            <span className="c c-none">/* 還沒排 */</span>
            {" "}
            <span className="c c-nav-flex">
              display: flex;
              <br />
              justify-content: space-between;
            </span>
            {" "}
            <span className="c c-nav-grid">
              display: grid;
              <br />
              grid-template-columns: 1fr 1fr;
            </span>
            {" "}
            <span className="c c-album-flex">
              display: flex;
              <br />
              flex-wrap: wrap;
            </span>
            {" "}
            <span className="c c-album-grid">
              display: grid;
              <br />
              grid-template-columns: repeat(3, 1fr);
            </span>
            {" "}
          </code>
          {" "}
        </div>
        {" "}
        <div className="stagebox" id="stagebox">
          {" "}
          <div className="box cards" id="cards">
            {" "}
            <div className="card">
              <span className="ic i1" />
              拿鐵
            </div>
            {" "}
            <div className="card">
              <span className="ic i2" />
              手沖
            </div>
            {" "}
            <div className="card">
              <span className="ic i3" />
              可頌
            </div>
            {" "}
          </div>
          {" "}
          <div className="box grid6" id="grid6">
            {" "}
            <div className="card">
              <span className="ic i1" />
              拿鐵
            </div>
            <div className="card">
              <span className="ic i2" />
              手沖
            </div>
            <div className="card">
              <span className="ic i3" />
              可頌
            </div>
            {" "}
            <div className="card">
              <span className="ic i4" />
              司康
            </div>
            <div className="card">
              <span className="ic i5" />
              冰滴
            </div>
            <div className="card">
              <span className="ic i6" />
              布丁
            </div>
            {" "}
          </div>
          {" "}
          <div className="box navbar" id="navbar">
            {" "}
            <div className="logo">
              <span className="dot" />
              小森咖啡
            </div>
            {" "}
            <div className="menus">
              <div className="menu">菜單</div>
              <div className="menu">課程</div>
              <div className="menu">門市</div>
              <div className="menu">預約</div>
            </div>
            {" "}
          </div>
          {" "}
          <div className="box album" id="album">
            {" "}
            <div className="ph a1" />
            <div className="ph a2" />
            <div className="ph a3" />
            <div className="ph a4" />
            <div className="ph a5" />
            <div className="ph a6" />
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
      <div hidden>
        {" "}
        <button data-set="lay=row" />
        {" "}
        <button data-set="lay=between" />
        {" "}
        <button data-set="lay=center" />
        {" "}
        <button data-set="lay=gap" />
        {" "}
        <button data-set="scene=grid lay=grid2" />
        {" "}
        <button data-set="lay=grid3" />
        {" "}
        <button data-set="lay=auto" />
        {" "}
        <button data-set="scene=nav lay=none" />
        {" "}
        <button data-set="lay=nav-flex" />
        {" "}
        <button data-set="lay=nav-grid" />
        {" "}
        <button data-set="scene=album lay=none" />
        {" "}
        <button data-set="lay=album-flex" />
        {" "}
        <button data-set="lay=album-grid" />
        {" "}
      </div>
      {" "}
      <div hidden>
        <button data-hl="" />
        <button data-hl="#cards" />
        <button data-hl="#css" />
        <button data-hl="#grid6" />
      </div>
      {" "}
    </>
  )
}
