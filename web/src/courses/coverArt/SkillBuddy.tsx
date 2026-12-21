import s from './SkillBuddy.module.css'

/** 封面共用的 AI 吉祥物(對應 skill-agent 演員):珍珠白圓球、藍色臉、頭頂插槽、星星天線。
 *  畫在自己的座標裡(圓心 80,39、半徑 18),放別處用外層 <g transform> 搬動和縮放 */
export function SkillBuddy() {
  return (
    <>
      {/* skill-agent 吉祥物:珍珠白圓球 + 藍色臉,頭頂有插槽,左側星星天線 */}
      <g className={s.buddyWrap}>
        <g className={s.buddy}>
          <path className={s.limb} d="M63.500 40c-4 1-6 4-5 7" />
          <path className={s.limb} d="M96.500 40c4 1 6 4 5 7" />
          <ellipse className={s.foot} cx="73" cy="56.500" rx="5" ry="2.600" />
          <ellipse className={s.foot} cx="87" cy="56.500" rx="5" ry="2.600" />
          <path className={s.stem} d="M68 22.500C66 18 66 14 67 11" />
          <path className={s.star} d="M67 5.500l1.300 2.700 3 .4-2.200 2.100.5 3-2.600-1.400-2.600 1.400.5-3-2.200-2.100 3-.4Z" />
          <circle className={s.ball} cx="80" cy="39" r="18" />
          <path className={s.shine} d="M68 29q4-5 10-6" />
          <rect className={s.slot} x="72" y="20.200" width="16" height="3.800" rx="1.900" />
          <ellipse className={s.cheek} cx="68.500" cy="43.500" rx="3" ry="1.800" />
          <ellipse className={s.cheek} cx="91.500" cy="43.500" rx="3" ry="1.800" />
          <circle className={s.eye} cx="72.500" cy="38.500" r="2.800" />
          <circle className={s.eye} cx="87.500" cy="38.500" r="2.800" />
          <circle className={s.eyeShine} cx="73.500" cy="37.400" r="1" />
          <circle className={s.eyeShine} cx="88.500" cy="37.400" r="1" />
          <path className={s.smile} d="M76 43.500q4 3.600 8 0" />
        </g>
      </g>
    </>
  )
}
