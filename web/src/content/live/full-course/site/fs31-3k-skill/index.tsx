// fs31-3k-skill:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "技能就像食譜卡"
export { css, js }

export default function Fs313kSkill() {
  return (
    <>
      {" "}
      <div className="page" data-v="shop" data-hi="none" data-n="0">
        {" "}
        <nav>
          <button type="button" data-set="v=shop">麵包店</button>
          <button type="button" data-set="v=card">食譜卡＝技能</button>
          <button type="button" data-set="v=diff">有什麼不同</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=shop">
          {" "}
          <div className="ttl">每次都要再教一次</div>
          {" "}
          <div className="msg me" data-if="n=1|2|3|4">新店員：老闆，檸檬塔要怎麼做？</div>
          {" "}
          <div className="msg" data-if="n=2|3|4">老闆：先盲烤塔皮，再煮餡，冷藏四小時。不要加色素！</div>
          {" "}
          <div className="msg me" data-k="again" data-if="n=3|4">（下一張訂單）老闆，檸檬塔要怎麼做？</div>
          {" "}
          <div className="msg" data-k="card" data-if="n=4">老闆：……我寫成一張食譜卡貼在牆上好了。</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=card">
          {" "}
          <div className="ttl">食譜卡與 SKILL.md</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="t1">
              <b>什麼時候用</b>
              <br />
              客人訂檸檬塔時｜使用者說「發版」時
            </div>
            {" "}
            <div className="card" data-k="t2">
              <b>步驟</b>
              <br />
              烤塔皮→煮餡→冷藏｜跑測試→改版號與紀錄→打標籤
            </div>
            {" "}
            <div className="card" data-k="t3">
              <b>規矩</b>
              <br />
              不加色素｜測試沒過不准發版
            </div>
            {" "}
            <div className="card" data-k="t4">「幫我發版」→ 找到 release 技能 → 照步驟做完 → 回報</div>
            {" "}
            <div className="card" data-k="path">
              <span className="mono">.claude/skills/release/SKILL.md</span>
            </div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=diff">
          {" "}
          <div className="ttl">三種「固定下來」的方法</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="rule">
              <b>專案規則</b>
              ：每次都要遵守的事（例如用繁體中文）
            </div>
            {" "}
            <div className="card" data-k="sh">
              <b>腳本</b>
              ：電腦照順序執行的指令（例如部署前檢查）
            </div>
            {" "}
            <div className="card" data-k="skill">
              <b>技能</b>
              ：有步驟、要判斷的流程（例如發版、審查）
            </div>
            {" "}
            <div className="card" data-k="call">技能的步驟裡，也可以叫 AI 去跑腳本</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">什麼流程值得寫成技能？</div>
          {" "}
          <div className="col">
            {" "}
            <div className="card" data-k="w1">步驟超過三步</div>
            {" "}
            <div className="card" data-k="w2">每次都要再交代一次</div>
            {" "}
            <div className="card" data-k="w3">漏一步就會出事：發版、審查程式、寫週報</div>
            {" "}
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="n=1" />
          <button data-set="n=2" />
          <button data-set="n=3" />
          <button data-set="hi=again" />
          <button data-set="n=4" />
          <button data-set="hi=card" />
          <button data-set="v=card" />
          <button data-set="hi=t1" />
          <button data-set="hi=t2" />
          <button data-set="hi=t3" />
          <button data-set="hi=t4" />
          <button data-set="hi=path" />
          <button data-set="v=diff" />
          <button data-set="hi=rule" />
          <button data-set="hi=sh" />
          <button data-set="hi=skill" />
          <button data-set="hi=call" />
          <button data-set="v=end" />
          <button data-set="hi=w3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
