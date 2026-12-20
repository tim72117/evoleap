// 檢查工具(check-script-interface.mjs)用的幾份名單。mjs 不能 import ts,所以放在這裡,
// 由 src/live/interfaceLists.test.ts 讀 ts 的實際匯出逐一比對,兩邊不一致測試就失敗。
export const TOOL_ICON_NAMES = ['spark', 'terminal', 'code', 'devtools', 'box', 'folder']
export const TOOL_FIELDS = ['label', 'icon', 'bar', 'pane', 'when', 'show', 'panelShow']
export const SLOTS = ['base', 'panel', 'rail', 'dock', 'overlay', 'full']

/** 讀 place.ts 的 PLACES.landscape 表的鍵(語意位置名稱);讀不到回傳 null(呼叫端要說清楚,不能整支丟錯) */
export function parsePlaceNames(src) {
  const block = src.slice(src.indexOf('export const PLACES')).match(/landscape:\s*\{([\s\S]*?)\n  \},/)?.[1] ?? ''
  const names = [...block.matchAll(/^\s+(\w+):\s*\{/gm)].map((m) => m[1])
  return names.length ? names : null
}
