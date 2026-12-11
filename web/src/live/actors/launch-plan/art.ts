// launch-plan 的圖像:全部是內嵌 SVG(48×48 的格子,顏色跟著 currentColor 與 CSS 變數),不用外部圖檔。
const wrap = (body: string, label: string): string => `<svg class="lp-ico" viewBox="0 0 48 48" role="img" aria-label="${label}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

/** 菜單頁:有標題列、一塊麵包圖和幾行字 */
export const menuIcon = (): string =>
  wrap(
    `<rect x="7" y="6" width="34" height="36" rx="4" fill="#fff"/><path d="M7 14h34"/><circle cx="12" cy="10" r="1" fill="currentColor"/><circle cx="16" cy="10" r="1" fill="currentColor"/>` +
      `<path d="M14 28c0-5 4-8 10-8s10 3 10 8z" fill="#f4c27a" stroke="#b9772a"/><path d="M13 33h22M13 37h14"/>`,
    '菜單頁',
  )

/** 訂購單:幾個欄位和一個送出鈕 */
export const orderIcon = (): string =>
  wrap(`<rect x="7" y="6" width="34" height="36" rx="4" fill="#fff"/><rect x="12" y="12" width="24" height="6" rx="2"/><rect x="12" y="21" width="24" height="6" rx="2"/><rect x="14" y="31" width="20" height="7" rx="3.500" fill="currentColor"/>`, '訂購單')

/** 靜態網站託管:雲端放著一疊檔案 */
export const staticIcon = (): string =>
  wrap(`<path d="M14 34a8 8 0 0 1-1-15.900A11 11 0 0 1 34 15a9 9 0 0 1 1 19z" fill="#eaf3ff" stroke="#3b6fd8"/><rect x="19" y="21" width="10" height="12" rx="1.500" fill="#fff" stroke="#3b6fd8"/><path d="M21.500 25h5M21.500 28.500h5" stroke="#3b6fd8"/>`, '靜態網站託管')

/** 伺服器:兩層機櫃,有指示燈 */
export const serverIcon = (): string =>
  wrap(`<rect x="8" y="8" width="32" height="14" rx="3" fill="#fff"/><rect x="8" y="26" width="32" height="14" rx="3" fill="#fff"/><circle cx="15" cy="15" r="1.800" fill="#2f9e5b" stroke="none"/><circle cx="15" cy="33" r="1.800" fill="#2f9e5b" stroke="none"/><path d="M22 15h12M22 33h12"/>`, '伺服器')

/** 自己的電腦:筆電 */
export const laptopIcon = (): string =>
  wrap(`<rect x="10" y="10" width="28" height="19" rx="2.500" fill="#fff"/><path d="M5 35h38l-3 4H8z" fill="#e8e1d6"/><path d="M19 15h10M19 20h6"/>`, '我的電腦')

/** 雲端資料庫:圓柱 */
export const cloudDbIcon = (): string =>
  wrap(`<ellipse cx="24" cy="12" rx="13" ry="5" fill="#fff"/><path d="M11 12v24c0 2.800 5.800 5 13 5s13-2.200 13-5V12"/><path d="M11 24c0 2.800 5.800 5 13 5s13-2.200 13-5" /><path d="M35 8.500l3-3M13 8.500l-3-3" stroke="#3b6fd8"/>`, '雲端資料庫')

/** 客人的手機 */
export const phoneIcon = (): string =>
  wrap(`<rect x="13" y="4" width="22" height="40" rx="5" fill="#fff"/><path d="M20 8h8"/><circle cx="24" cy="38" r="1.500" fill="currentColor"/>`, '客人的手機')

export const checkBadge = (): string => `<svg class="lp-badge ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2f9e5b"/><path d="M7 12.500l3.500 3.500L17 9" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></svg>`
export const crossBadge = (): string => `<svg class="lp-badge bad" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d92d20"/><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/></svg>`
export const warnBadge = (): string => `<svg class="lp-badge warn" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d99a00"/><path d="M12 7v6M12 16.500v.5" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/></svg>`

/** 流程圖上一站的名稱 */
export const NODE_LABEL = { phone: '客人', static: '靜態託管', server: '伺服器', local: '我的電腦', cloud: '雲端資料庫' } as const
export const NODE_ICON = { phone: phoneIcon, static: staticIcon, server: serverIcon, local: laptopIcon, cloud: cloudDbIcon } as const

export const iconOf = wrap

/** 網址列:一個地球 */
export const urlIcon = (): string => wrap(`<circle cx="24" cy="24" r="16" fill="#fff"/><path d="M8 24h32M24 8c-6 5-6 27 0 32M24 8c6 5 6 27 0 32"/>`, '網址')
/** 畫面的程式:角括號 */
export const codeIcon = (): string => wrap(`<rect x="7" y="9" width="34" height="30" rx="4" fill="#fff"/><path d="M19 18l-6 6 6 6M29 18l6 6-6 6"/>`, '畫面的程式')
/** 任何人:眼睛 */
export const anyoneIcon = (): string => wrap(`<path d="M5 24c5-9 12-13 19-13s14 4 19 13c-5 9-12 13-19 13S10 33 5 24z" fill="#fff"/><circle cx="24" cy="24" r="6" fill="currentColor"/>`, '任何人')
/** 寄信服務:信封 */
export const mailIcon = (): string => wrap(`<rect x="6" y="11" width="36" height="26" rx="4" fill="#fff"/><path d="M7 14l17 12 17-12"/>`, '寄信服務')
/** 金鑰 */
export const keyIcon = (): string => wrap(`<circle cx="16" cy="24" r="8" fill="#fff"/><circle cx="16" cy="24" r="2.500" fill="currentColor"/><path d="M24 24h18M36 24v7M42 24v5"/>`, '金鑰')
