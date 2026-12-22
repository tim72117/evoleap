// Meet 視窗用的線條圖示(24×24、currentColor、aria-hidden):取代文字符號,避免字型顯示成方塊。
const P: Record<string, string> = {
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  micoff: '<path d="M9 9V6.5a3 3 0 0 1 5.6-1.5M15 10.5V11.5a3 3 0 0 1-4.7 2.5M5.5 11.5a6.5 6.5 0 0 0 10.8 4.9M12 18v2.5M4 4l16 16"/>',
  videooff: '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h7A1.5 1.5 0 0 1 14 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 4 16.5zM14 11l5.5-3v8L14 13M4 4l16 16"/>',
  present: '<rect x="3.5" y="5" width="17" height="11" rx="2"/><path d="M12 14V8.5M9.5 11 12 8.5l2.5 2.5M8.5 19.5h7"/>',
  smile: '<circle cx="12" cy="12" r="8"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>',
  hand: '<path d="M8 12V6.5a1.2 1.2 0 0 1 2.4 0V11M10.4 11V5a1.2 1.2 0 0 1 2.4 0v6M12.8 11V6a1.2 1.2 0 0 1 2.4 0v6M15.2 12V8.5a1.2 1.2 0 0 1 2.4 0V14a6 6 0 0 1-6 6h-.6a5 5 0 0 1-4-2L4.5 14a1.3 1.3 0 0 1 2-1.6L8 14"/>',
  more: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  kebab: '<circle cx="12" cy="6" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18" r="1.4"/>',
  hangup: '<path d="M3.5 14.5c4.8-4.2 12.2-4.2 17 0l-2.2 2.6-3.1-1.6v-2.3a10 10 0 0 0-6.4 0v2.3L5.7 17.1z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  caption: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M8 11h3M13 11h3M8 14.5h8"/>',
}
export type McIcon = keyof typeof P
export const icon = (name: McIcon, size = 1.1): string => {
  const d = P[name]
  if (!d) throw new Error(`meet-call 沒有圖示「${name}」`)
  return `<svg class="mc-ic" viewBox="0 0 24 24" width="${size}em" height="${size}em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`
}
