// mark.ts — 圈選:直接標在目標元素本身(半透明底色閃動),不另疊一層,層級跟著元素。舞台的 callout 與帶著做的互動點(GuideLayer)共用。
import './mark.css'

const usesAfter = (el: Element): boolean => {
  const content = getComputedStyle(el, '::after').content
  return !!content && content !== 'none' && content !== 'normal'
}

/**
 * 標上圈選。alpha 不寫:用 CSS 動畫自己閃(一般網頁);
 * 寫了:舞台依時間決定濃淡(影片要能逐格重現,不能用 CSS 動畫),每一格呼叫一次。
 */
export function setMark(el: HTMLElement, alpha?: number): void {
  if (!el.hasAttribute('data-guide-mark')) {
    // 圈選畫在 ::after 上;向量圖形畫不出來、自己已經用了 ::after 的元素(例如手機外框的側鍵)改用別的畫法
    const alt = typeof SVGElement !== 'undefined' && el instanceof SVGElement ? 'svg' : usesAfter(el) ? 'line' : ''
    if (alt) el.setAttribute('data-guide-mark-alt', alt)
    el.setAttribute('data-guide-mark', '')
    // ::after 要有定位的父元素;原本就有定位的(absolute、fixed…)不能改掉
    if ((getComputedStyle(el).position || 'static') === 'static') el.setAttribute('data-guide-mark-rel', '')
  }
  if (alpha !== undefined) {
    el.setAttribute('data-guide-mark', 'timed')
    el.style.setProperty('--guide-mark-a', alpha.toFixed(3))
  }
}

export function clearMark(el: HTMLElement): void {
  el.removeAttribute('data-guide-mark')
  el.removeAttribute('data-guide-mark-rel')
  el.removeAttribute('data-guide-mark-alt')
  el.style.removeProperty('--guide-mark-a')
}
