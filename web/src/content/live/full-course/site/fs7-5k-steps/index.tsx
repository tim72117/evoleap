// fs7-5k-steps:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小步走，把規則寫給 AI"
export { css, js }

export default function Fs75kSteps() {
  return (
    <>
      {" "}
      <div className="page" data-v="size" data-hi="none" data-w="no">
        {"\n"}
        <nav>
          <button type="button" data-set="v=size">大與小</button>
          <button type="button" data-set="v=loop">五步驟</button>
          <button type="button" data-set="v=md">CLAUDE.md</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=size">
          {"\n"}
          <div className="ttl">一大步 vs 很多小步</div>
          {"\n"}
          <div className="col">
            {"\n"}
            <div className="card" data-k="big">
              <b>一次做完「會員系統」</b>
              <div className="big">37 個檔案　+2,140 行</div>
              <div className="muted">出錯了不知道是哪一段</div>
            </div>
            {"\n"}
            <div className="card" data-k="small">
              <b>拆成小步，其中一步</b>
              <div className="big">3 個檔案　+40 行</div>
              <div className="muted">看得懂、測得到，壞了只要退一步</div>
            </div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=loop">
          {"\n"}
          <div className="ttl">每一小步走同一圈</div>
          {"\n"}
          <div className="col" data-k="loop">
            {"\n"}
            <div className="card" data-k="l1">1　先看方案</div>
            <div className="card" data-k="l2">2　只改一小步</div>
            <div className="card" data-k="l3">3　看 diff</div>
            <div className="card" data-k="l4">4　跑測試</div>
            <div className="card" data-k="l5">5　commit，回到 1</div>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=md">
          {"\n"}
          <div className="sub">profile / CLAUDE.md</div>
          {"\n"}
          <div className="code" data-k="md">
            {"# 專案說明\n\n個人介紹頁，頁面在 src/pages，樣式在 src/styles。"}
            <span data-if="w=yes">{"\n\n## 改程式的流程\n1. 先列出方案和步驟，等我確認再動手\n2. 一次只做一小步\n3. 做完給我看 diff\n4. 跑 npm test，通過才 commit\n5. 一個 commit 只放一件事"}</span>
          </div>
          {"\n"}
          <div className="muted">寫具體的動作，不要寫「要小心」</div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">小步走</div>
          {"\n"}
          <div className="col">
            {"\n  "}
            <div className="card" data-k="flow">方案 → 小步 → diff → 測試 → commit</div>
            {"\n  "}
            <div className="card" data-k="file">寫進 CLAUDE.md</div>
            {"\n  "}
            <div className="card" data-k="concrete">規則寫具體的動作</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="hi=big" />
          <button data-set="hi=small" />
          <button data-set="v=loop" />
          <button data-set="hi=l1" />
          <button data-set="hi=l2" />
          <button data-set="hi=l3" />
          <button data-set="hi=l4" />
          <button data-set="hi=l5" />
          <button data-set="hi=loop" />
          <button data-set="v=md" />
          <button data-set="hi=md" />
          <button data-set="w=yes" />
          <button data-set="v=end" />
          <button data-set="hi=flow" />
          <button data-set="hi=file" />
          <button data-set="hi=concrete" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
