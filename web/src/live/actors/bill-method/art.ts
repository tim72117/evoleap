// bill-method 的圖像:全部是內嵌 SVG(48×48 的格子,顏色跟著 currentColor),不用外部圖檔。
const wrap = (body: string, label: string): string =>
  `<svg class="bm-ico" viewBox="0 0 48 48" role="img" aria-label="${label}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

const ICONS: Record<string, string> = {
  // 收費循環
  '1': `<circle cx="20" cy="16" r="6"/><path d="M8 38c0-7 5-11 12-11s12 4 12 11"/><path d="M33 22l4 4 8-9"/>`,
  '2': `<rect x="6" y="11" width="36" height="26" rx="4"/><path d="M6 19h36"/><path d="M12 30h10"/>`,
  '3': `<rect x="11" y="22" width="26" height="18" rx="4"/><path d="M17 22v-5a7 7 0 0 1 13-3.500"/><circle cx="24" cy="31" r="2" fill="currentColor"/>`,
  '4': `<circle cx="24" cy="24" r="17"/><rect x="17" y="17" width="14" height="14" rx="2" fill="currentColor"/>`,
  // 適用的服務
  ongoing: `<rect x="7" y="10" width="34" height="31" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/><path d="M15 28h5M24 28h5M15 34h5"/>`,
  data: `<ellipse cx="24" cy="12" rx="14" ry="5"/><path d="M10 12v12c0 3 6 5 14 5s14-2 14-5V12"/><path d="M10 24v12c0 3 6 5 14 5s14-2 14-5V24"/>`,
  cost: `<rect x="8" y="8" width="32" height="13" rx="3"/><rect x="8" y="27" width="32" height="13" rx="3"/><circle cx="14" cy="14.500" r="1.500" fill="currentColor"/><circle cx="14" cy="33.500" r="1.500" fill="currentColor"/><path d="M22 14.500h12M22 33.500h12"/>`,
  value: `<path d="M7 40h34"/><path d="M10 33l9-9 7 6 13-16"/><path d="M31 14h8v8"/>`,
  // 要注意的事項
  reason: `<path d="M24 41S7 30 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 23-17 23z"/>`,
  cancel: `<path d="M12 6h18l8 8v28H12z"/><path d="M30 6v8h8"/><path d="M18 24h14M18 31h14"/>`,
  monthly: `<rect x="7" y="10" width="34" height="31" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/><path d="M19 30l4 4 7-8"/>`,
  fail: `<rect x="6" y="11" width="36" height="26" rx="4"/><path d="M6 19h36"/><path d="M20 25l8 8M28 25l-8 8"/>`,
  remind: `<path d="M12 34V22a12 12 0 0 1 24 0v12l3 4H9z"/><path d="M20 42h8"/>`,
  truth: `<path d="M24 5l16 6v12c0 10-7 17-16 20C15 40 8 33 8 23V11z"/><path d="M17 24l5 5 9-10"/>`,
  // 續約的回圈
  repeat: `<path d="M8 22v-3a8 8 0 0 1 8-8h24"/><path d="M34 5l6 6-6 6"/><path d="M40 26v3a8 8 0 0 1-8 8H8"/><path d="M14 43l-6-6 6-6"/>`,
}
export const icon = (id: string, label: string): string => wrap(ICONS[id] ?? '', label)
