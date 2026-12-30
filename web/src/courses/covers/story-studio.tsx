import type { CoverProps } from '.'
import s from './story-studio.module.css'

// 「我的第一本 AI 故事書」封面:翻開的故事書,書頁上跳出小狐狸、星星、雲朵,旁邊一支魔法鉛筆與對話泡泡。
// 全部自己畫的示意圖形,不用真實品牌;文字在左、插圖在右,不重疊。顏色在 story-studio.module.css 的 --ss-*。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 100 90" role="presentation">
      {/* 背景光暈與雲朵 */}
      <circle className={s.glow} cx="52" cy="40" r="38" />
      <g className={s.cloud}>
        <path d="M10 26a5 5 0 0 1 5-5 7 7 0 0 1 13-1 5 5 0 0 1 2 10H14a4.5 4.5 0 0 1-4-4Z" />
      </g>
      <g className={`${s.cloud} ${s.cloud2}`}>
        <path d="M76 12a4 4 0 0 1 4-4 5.5 5.5 0 0 1 10-.5 4 4 0 0 1 1.5 8H79a3.5 3.5 0 0 1-3-3.5Z" />
      </g>

      {/* 星星 */}
      <path className={`${s.star} ${s.s1}`} d="M30 8l1.6 4.2 4.2 1.6-4.2 1.6L30 19.6l-1.6-4.2-4.2-1.6 4.2-1.6Z" />
      <path className={`${s.star} ${s.s2}`} d="M86 34l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2Z" />
      <path className={`${s.star} ${s.s3}`} d="M58 6l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" />

      {/* 對話泡泡 */}
      <g className={s.bubbleG}>
        <rect className={s.bubble} x="62" y="14" width="30" height="15" rx="7" />
        <path className={s.bubble} d="M68 28l-3 6 8-4Z" />
        <circle className={s.dot} cx="71" cy="21.5" r="1.6" />
        <circle className={s.dot} cx="77" cy="21.5" r="1.6" />
        <circle className={s.dot} cx="83" cy="21.5" r="1.6" />
      </g>

      {/* 小狐狸(坐在書頁上方探出來) */}
      <g className={s.fox}>
        <path className={s.tail} d="M63 54c10-2 14-12 9-18-2 8-6 11-14 12Z" />
        <path className={s.tailTip} d="M69 42c1.6-1.6 3-3.6 3.4-6-1.6 2-3.4 3.6-5.4 4.6Z" />
        <path className={s.foxBody} d="M36 56c0-10 6-16 14-16s14 6 14 16Z" />
        <path className={s.foxBelly} d="M44 56c0-6 2.6-9 6-9s6 3 6 9Z" />
        <path className={s.foxHead} d="M38 33l3-11 8 6h6l8-6 3 11c1 7-5 12-14 12s-15-5-14-12Z" />
        <path className={s.foxEar} d="M42 28l-.8-4.6 3.8 2.8Zm17.5 0l.8-4.6-3.8 2.8Z" />
        <path className={s.foxCheek} d="M39 36c4 1 7 5 11 9-8 0-13-3-13-7 0-1 .8-2 2-2Zm22 0c-4 1-7 5-11 9 8 0 13-3 13-7 0-1-.8-2-2-2Z" />
        <circle className={s.eye} cx="44.5" cy="36" r="1.5" />
        <circle className={s.eye} cx="55.5" cy="36" r="1.5" />
        <path className={s.nose} d="M48.4 40.4h3.2L50 42Z" />
      </g>

      {/* 翻開的書 */}
      <path className={s.shadow} d="M8 80c14 4 28 4 42 0 14 4 28 4 42 0v4c-14 4-28 4-42 0-14 4-28 4-42 0Z" />
      <path className={s.cover3} d="M6 56l44 6 44-6v22l-44 6-44-6Z" />
      <path className={s.pageL} d="M9 52c13-4 28-3 41 4v24c-13-6-28-7-41-4Z" />
      <path className={s.pageR} d="M91 52c-13-4-28-3-41 4v24c13-6 28-7 41-4Z" />
      <path className={s.fold} d="M50 56v24" />
      <path className={s.line} d="M15 62c8-2 17-1 29 4M15 68c8-2 17-1 29 4M15 74c6-1.4 12-.8 20 2" />
      <path className={s.line} d="M85 62c-8-2-17-1-29 4M85 68c-8-2-17-1-29 4" />
      <rect className={s.pic} x="60" y="68" width="20" height="9" rx="2" />
      <path className={s.hill} d="M60 77l6-6 4 4 3-3 7 5Z" />
      <circle className={s.sun} cx="75" cy="71.8" r="1.8" />

      {/* 魔法鉛筆 */}
      <g className={s.pencil}>
        <path className={s.pBody} d="M4 74l22-22 5 5-22 22Z" />
        <path className={s.pBand} d="M20.4 56.6l5-5 2.6 2.6-5 5Z" />
        <path className={s.pWood} d="M4 74l5 5-8 2Z" />
        <path className={s.pLead} d="M2.4 78.6l2 2-3.4.6Z" />
        <path className={s.pEraser} d="M26 52l3-3 5 5-3 3Z" />
        <path className={s.trail} d="M6 83c8 4 14 2 20 3" />
      </g>
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.kicker}>國小 3–6 年級</p>
        <p className={s.title}>我的第一本<br />AI 故事書</p>
        <p className={s.sub}>說一個點子,AI 幫你畫出故事</p>
        <ul className={s.tags}>
          <li>想角色</li>
          <li>編故事</li>
          <li>畫插圖</li>
        </ul>
      </div>
      {children}
    </div>
  )
}
