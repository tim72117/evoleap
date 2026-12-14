// lt-life-tools-t3-2-cup:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "紙杯抽籤"
export { css, js }

export default function LtLifeToolsT32Cup() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="tabs">
          <button className="tab" data-go="1">抽一張</button>
          <button className="tab" data-go="2">忘了拿出來</button>
          <button className="tab" data-go="3">又抽到他</button>
          <button className="tab" data-go="4">工具的做法</button>
        </div>
        {" "}
        <div className="scene">
          {" "}
          <div className="cupwrap">
            {" "}
            <svg className="cup" viewBox="0 0 300 300" aria-hidden="true">
              {" "}
              <path d="M40 60 L260 60 L230 290 L70 290 Z" fill="#f4efe6" stroke="#b9a98f" strokeWidth="5" />
              {" "}
              <ellipse cx="150" cy="60" rx="110" ry="18" fill="#e9e0cf" stroke="#b9a98f" strokeWidth="5" />
              {" "}
              <g fill="#fffdf6" stroke="#cdbf9e" strokeWidth="2">
                {" "}
                <rect x="80" y="30" width="44" height="34" rx="4" transform="rotate(-14 102 47)" />
                {" "}
                <rect x="120" y="22" width="44" height="34" rx="4" transform="rotate(8 142 39)" />
                {" "}
                <rect x="165" y="30" width="44" height="34" rx="4" transform="rotate(-6 187 47)" />
                {" "}
                <rect x="100" y="40" width="44" height="34" rx="4" transform="rotate(18 122 57)" />
                {" "}
                <rect x="150" y="42" width="44" height="34" rx="4" transform="rotate(-20 172 59)" />
                {" "}
              </g>
              {" "}
            </svg>
            {" "}
            <div className="cap">紙杯裡 12 張紙條</div>
            {" "}
          </div>
          {" "}
          <div className="slip s1 r1">林家豪</div>
          {" "}
          <div className="say r1 a">🎁 第 1 份禮物：林家豪</div>
          {" "}
          <div className="back r2">
            紙條
            <br />
            放回杯子了 ↩
          </div>
          {" "}
          <div className="say r3 b">🎁 第 2 份禮物：又是林家豪！</div>
          {" "}
          <div className="crowd r3">台下：「又是他！」😆</div>
          {" "}
        </div>
        {" "}
        <div className="tool r4">
          {" "}
          <div className="col">
            <div className="ct">還沒抽（11 人）</div>
            <div className="chips">
              <i>陳怡君</i>
              <i>王佩珊</i>
              <i>張志明</i>
              <i>李欣怡</i>
              <i>黃俊傑</i>
              <i>吳雅雯</i>
              <i>劉建宏</i>
              <i>蔡淑芬</i>
              <i>楊宗翰</i>
              <i>許雅筑</i>
              <i>鄭文彬</i>
            </div>
          </div>
          {" "}
          <div className="mv">
            抽中的
            <br />
            移到這邊 ⟶
          </div>
          {" "}
          <div className="col hit">
            <div className="ct">已抽中</div>
            <div className="chips">
              <i>林家豪</i>
            </div>
          </div>
          {" "}
          <div className="rule">
            下一次只從「還沒抽」裡抽，
            <b>不會再抽到同一個人</b>
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
