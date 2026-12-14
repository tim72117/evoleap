// fs14-3k-devices:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "同一個網頁，不同裝置"
export { css, js }

export default function Fs143kDevices() {
  return (
    <>
      {" "}
      <div className="page" data-v="shop" data-hi="none" data-m="0" data-w="pc" data-h="none">
        {" "}
        <nav>
          <button type="button" data-set="v=shop">首頁</button>
          <button type="button" data-set="v=hover">沒有滑鼠</button>
          <button type="button" data-set="v=size">尺寸</button>
          <button type="button" data-set="v=browser">瀏覽器</button>
          <button type="button" data-set="v=test">怎麼測</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=shop">
          {" "}
          <div className="ttl">你用電腦做網站，客人多半用手機看</div>
          <div className="scr" data-k="scr">
            <div className="hd">
              <b>小森選物</b>
              <span>分類 ▾　關於我們</span>
            </div>
            <div className="ban">冬季新品：手工皂禮盒、香氛蠟燭，限量 50 組</div>
            <div className="three">
              <div>手工皂</div>
              <div>蠟燭</div>
              <div>杯墊</div>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hover">
          {" "}
          <div className="ttl">差異一：手機沒有滑鼠</div>
          <div className="scr">
            <div className="hd">
              <b>小森選物</b>
              <span data-k="menu">分類 ▾　關於我們</span>
            </div>
            <div className="card drop" data-if="m=1">手工皂 · 蠟燭 · 杯墊</div>
            <div className="three">
              <div>手工皂</div>
              <div>蠟燭</div>
              <div>杯墊</div>
            </div>
          </div>
          <div className="card" data-if="m=1">電腦：滑鼠移上去，選單展開</div>
          <div className="card" data-k="no" data-if="m=2">手機：手指沒辦法「移上來」，選單可能永遠看不到</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=size">
          {" "}
          <div className="ttl">差異二：螢幕尺寸</div>
          <div className="chips">
            <button className="chip" data-set="w=tab">平板</button>
            <button className="chip" data-set="w=ph">手機</button>
          </div>
          {" "}
          <div className="frame">
            <div className="promo">
              <span>雙 11 全館八折</span>
              <i className="x" data-k="x">×</i>
            </div>
            <div className="wide" data-k="ban">冬季新品：手工皂禮盒、香氛蠟燭、木質杯墊，限量 50 組</div>
            <div className="three">
              <div>手工皂</div>
              <div>蠟燭</div>
              <div>杯墊</div>
            </div>
          </div>
          <div className="card" data-if="h=ban">橫幅寫死 900px 寬，手機只有 390px，被切掉一半</div>
          <div className="card" data-if="h=x">關閉鈕只有 16px，手指至少要 44px 才按得準</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=browser">
          {" "}
          <div className="ttl">差異三：瀏覽器</div>
          <div className="sub">同一份程式，不同的引擎</div>
          <div className="grid">
            <div className="card" data-k="c">
              <b>Chrome</b>
            </div>
            <div className="card" data-k="sf">
              <b>Safari</b>
            </div>
            <div className="card" data-k="f">
              <b>Firefox</b>
            </div>
          </div>
          <div className="card" data-k="ios">iPhone 上不管裝哪個瀏覽器，底下幾乎都是 Safari 的引擎</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=test">
          {" "}
          <div className="ttl">所以要怎麼測？</div>
          <div className="col">
            <div className="card" data-k="sim">
              <b>電腦上模擬手機</b>
              <div>抓得到大部分版面問題</div>
            </div>
            <div className="card" data-k="real">
              <b>真的手機</b>
              <div>才抓得到觸控手感、iPhone 的 Safari 怪癖</div>
            </div>
            <div className="card" data-k="zoom">例：點輸入框畫面突然放大（字小於 16px）</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">只在手機壞，通常是三種差異之一</div>
          <div className="card" data-k="all">
            <div className="big">尺寸 · 觸控 · 瀏覽器</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=shop" />
          <button data-set="hi=scr" />
          <button data-set="v=hover" />
          <button data-set="hi=menu" />
          <button data-set="m=1" />
          <button data-set="m=2" />
          <button data-set="hi=no" />
          <button data-set="v=size" />
          <button data-set="w=tab" />
          <button data-set="w=ph" />
          <button data-set="h=ban" />
          <button data-set="hi=ban" />
          <button data-set="h=x" />
          <button data-set="hi=x" />
          <button data-set="v=browser" />
          <button data-set="hi=ios" />
          <button data-set="v=test" />
          <button data-set="hi=sim" />
          <button data-set="hi=real" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
          <button data-set="hi=zoom" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
