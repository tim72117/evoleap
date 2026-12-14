// web01-net:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "輸入網址之後"
export { css, js }

export default function Web01Net() {
  return (
    <>
      {" "}
      <div className="page" data-step="idle" data-path="home" data-known="no" data-hi="none">
        {" "}
        <div className="stage">
          {" "}
          <div className="box browser" id="browser">
            {" "}
            <div className="h">瀏覽器</div>
            {" "}
            <div className="bar" id="addressbar">
              {" "}
              <input id="addr" type="text" placeholder="輸入網址" autoComplete="off" aria-label="網址" />
              {" "}
              <button type="button" id="go">前往</button>
              {" "}
            </div>
            {" "}
            <div className="ipnote" id="ipnote">
              伺服器的位置：
              <b id="ip">還不知道</b>
            </div>
            {" "}
            <div className="view" id="pageview" />
            {" "}
          </div>
          {" "}
          <div className="mid">
            {" "}
            <div className="box dns" id="dns">
              {" "}
              <div className="h">DNS（網域的電話簿）</div>
              {" "}
              <div className="row" id="dnsrow">
                <span>www.example.com</span>
                <b>93.184.216.34</b>
              </div>
              {" "}
            </div>
            {" "}
            <div className="mail" id="mail">
              <div className="who" id="who" />
              <div className="msg" id="msg" />
            </div>
            {" "}
            <button type="button" id="next">下一步</button>
            {" "}
          </div>
          {" "}
          <div className="box server" id="server">
            {" "}
            <div className="h">伺服器（一直開著的電腦）</div>
            {" "}
            <div className="ip2">93.184.216.34</div>
            {" "}
            <div className="file" id="file">index.html</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
        <div hidden>
          <button data-set="step=idle" />
          <button data-set="step=entered" />
          <button data-set="step=asking" />
          <button data-set="step=resolved" />
          <button data-set="step=requested" />
          <button data-set="step=responded" />
          <button data-set="step=rendered" />
          <button data-set="step=idle known=no" />
          <button data-set="step=entered path=home known=no" />
          <button data-set="step=entered path=menu known=yes" />
          <button data-set="step=asking" />
          <button data-set="hi=none" />
          <button data-set="hi=browser" />
          <button data-set="hi=dns" />
          <button data-set="hi=server" />
          <button data-set="hi=addr" />
          <button data-set="hi=page" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
