// fs15-1k-leak:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "金鑰外洩之後"
export { css, js }

export default function Fs151kLeak() {
  return (
    <>
      {" "}
      <div className="page" data-v="key" data-hi="none" data-n="0" data-t="0" data-c="0" data-f="0">
        {" "}
        <nav>
          <button type="button" data-set="v=key">金鑰</button>
          <button type="button" data-set="v=leak">外洩</button>
          <button type="button" data-set="v=hist">刪掉？</button>
          <button type="button" data-set="v=fix">換鎖</button>
          <button type="button" data-set="v=prevent">預防</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=key">
          {" "}
          <div className="ttl">金鑰是什麼？</div>
          <div className="sub">寄信、付款、雲端，每個服務都給你一串</div>
          <div className="col">
            <div className="card" data-k="id">證明「我是這個帳號」</div>
            <div className="card" data-k="door" data-if="n=1">
              <div className="big">金鑰 = 你家大門的鑰匙</div>
              拿到它的人，能用你的帳號、花你的錢
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=leak">
          {" "}
          <div className="ttl">推上公開的 GitHub 之後……</div>
          <div className="col">
            <div className="card" data-if="t=1|2|3|4">
              <b>00:00</b>
              {"　push 了程式，裡面夾著金鑰 "}
              <span className="mono">sk_live_9fQ…</span>
            </div>
            <div className="card" data-if="t=2|3|4">
              <b>幾分鐘後</b>
              {"　掃描機器人找到它"}
            </div>
            <div className="card" data-if="t=3|4">
              <b>20 分鐘後</b>
              {"　有人用你的帳號開了一堆機器"}
            </div>
            <div className="card" data-k="bill" data-if="t=4">
              <b>隔天</b>
              {"　帳單 "}
              <b>NT$ 48,000</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=hist">
          {" "}
          <div className="ttl">刪掉再推一次，安全了嗎？</div>
          <div className="sub">Git 紀錄像相簿，每次提交拍一張</div>
          <div className="grid">
            <div className="card">
              <span className="muted">第 1 張</span>
              <br />
              首頁
            </div>
            <div className="card" data-k="photo">
              <span className="muted">第 2 張</span>
              <br />
              {"加付款 "}
              <b>金鑰在這張裡</b>
            </div>
            <div className="card">
              <span className="muted">第 3 張</span>
              <br />
              刪掉金鑰
            </div>
          </div>
          <div className="card" data-k="copies" data-if="c=1">別人下載的副本、搜尋引擎的快取、各種紀錄：收不回來</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=fix">
          {" "}
          <div className="ttl">正確做法：換鎖</div>
          <div className="col">
            <div className="card" data-k="revoke">
              1. 到服務後台
              <b>撤銷</b>
              舊金鑰、產生新的
            </div>
            <div className="card" data-k="dead">
              舊金鑰立刻失效
              <div className="muted">sk_live_9fQ… 已撤銷 ✗</div>
            </div>
            <div className="card" data-k="later" data-if="f=1">2. 更新設定　3. 之後才清理紀錄</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=prevent">
          {" "}
          <div className="ttl">怎麼預防？</div>
          <div className="code" data-k="env">{"# .gitignore\n.env"}</div>
          <div className="col">
            <div className="card" data-k="env2">
              {"金鑰放在 "}
              <b>.env</b>
              ，它不進 Git
            </div>
            <div className="card" data-k="ex">
              {"只把不含真實值的 "}
              <b>.env.example</b>
              {" 放進 Git"}
            </div>
            <div className="card" data-k="cloud">雲端用「機密」設定存放</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">金鑰外洩，刪掉不夠</div>
          <div className="card" data-k="all">
            <div className="big">先換鎖，再收拾</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=key" />
          <button data-set="hi=id" />
          <button data-set="n=1" />
          <button data-set="hi=door" />
          <button data-set="v=leak" />
          <button data-set="t=1" />
          <button data-set="t=2" />
          <button data-set="t=3" />
          <button data-set="t=4" />
          <button data-set="hi=bill" />
          <button data-set="v=hist" />
          <button data-set="hi=photo" />
          <button data-set="c=1" />
          <button data-set="hi=copies" />
          <button data-set="v=fix" />
          <button data-set="hi=revoke" />
          <button data-set="hi=dead" />
          <button data-set="f=1" />
          <button data-set="hi=later" />
          <button data-set="v=prevent" />
          <button data-set="hi=env" />
          <button data-set="hi=ex" />
          <button data-set="hi=cloud" />
          <button data-set="v=end" />
          <button data-set="hi=all" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
