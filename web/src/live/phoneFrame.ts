// phoneFrame.ts — 網頁大小呈現(look: card)的手機外框,chat 與 browser 共用:外層加 .pf-phone(機身),裡面一層 .pf-screen(螢幕),
// 螢幕的最上面放 PHONE_STATUS、最下面放 PHONE_HOME。尺寸用 em,字級由 webSize 設定。
import './phoneFrame.css'

/** 訊號與電量 */
const SYSTEM_ICONS =
  '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.500" width="3" height="6.500" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
  '<svg viewBox="0 0 27 13"><rect x="0.500" y="0.500" width="23" height="12" rx="3.500" fill="none" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="17" height="9" rx="2"/><rect x="25" y="4" width="2" height="5" rx="1" opacity="0.4"/></svg>'

export const PHONE_STATUS = `<div class="pf-status" aria-hidden="true"><b>9:41</b><i class="pf-island"></i><span class="pf-sys">${SYSTEM_ICONS}</span></div>`
export const PHONE_HOME = '<i class="pf-home" aria-hidden="true"></i>'
