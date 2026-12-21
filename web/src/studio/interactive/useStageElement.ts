import { useEffect, useState } from 'react'

/** 看得到、按得到:保留中的舞台(inert)、腳本關掉的 rail(flatStage.css:data-fs-rail="off",互動期間 data-static 不算)都不掛 */
export const usable = (el: HTMLElement): boolean => !el.closest('[inert]') && !(el.matches('[data-slot="rail"]') && el.closest('.fs-root[data-fs-rail="off"]:not([data-static])'))

/** 舞台或對話框裡動態掛上的元素(浮動工具列、MCP 框的內容位置):盯著它出現、藏起、消失 */
export function useStageElement(selector: string): HTMLElement | null {
  const [el, setEl] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const find = (): void => setEl(Array.from(document.querySelectorAll<HTMLElement>(selector)).find(usable) ?? null)
    const watch = new MutationObserver(find)
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'inert', 'data-fs-rail', 'data-static'] })
    find()
    return () => watch.disconnect()
  }, [selector])
  return el
}

/** 舞台的浮動工具列(live/stage.ts mountToolbar) */
export const TOOL_RAIL = '.st-bar[data-slot="rail"]:not([hidden])'
