// 舞台的右側浮動工具列(版位 rail):工具列整個由舞台擁有,不屬於任何演員。純函式:同樣的輸入一定同樣的結果(seek 到哪一格都一樣)。
// 腳本在 cast 該演員旁宣告「這位演員有一顆工具列按鈕」:
//   "ed": { "actor": "editor", "hidden": true, "tool": { "label": "編輯器", "icon": "code" } }     按鈕開關這位演員的面板(layout.place 的 panel 版位)
//   "as": { "actor": "ai-assistant" }                                                      演員自己的預設按鈕(演員定義的 toolbar:「交給 AI」),不用寫 tool
//   "x":  { "actor": "...", "tool": false }                                                 關掉演員預設的按鈕
//   "ws": { "actor": "env-tabs", "props": { "float": ["term", "files"] },                    多顆按鈕:tool 寫清單,每顆一個 pane(演員自己的分頁/面板代號,env-tabs 的 float 分頁)
//           "tool": [ { "label": "終端機", "icon": "terminal", "pane": "term", "when": ".ad-cta", "show": ".site-ready", "panelShow": ".site-ready" },
//                     { "label": "檔案", "icon": "folder", "pane": "files" } ] }
//   每顆的 when(基底畫面看得到這個 CSS 選擇器 → 按鈕呼吸提示)、show(看得到才顯示按鈕,沒寫一直顯示)、panelShow(看得到才畫面板,沒寫跟 show 一樣)都是選填。
// 按鈕由舞台畫(順序 = cast 順序)、點了由舞台改那位演員的排位狀態;演員只回報「開著沒、用過沒、輪到用它」(ActorInstance.toolState)。
// 顯示與否:layout.toolbar(true、false、"used")決定整條;某位演員退場或被排位成 show:false 時,他的按鈕跟著不出現,全部都不出現整條就藏起來(位置照留)。

/** 工具列的圖示名稱 → 線條圖示 */
const icon = (d: string, cls = ''): string => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
export const TOOL_ICONS: Readonly<Record<string, string>> = {
  spark: '<svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>',
  terminal: icon('M5 7l5 5-5 5M13 17h6'),
  code: icon('M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'),
  devtools: icon('M4 4h16v8M4 4v16h8M13 12l7 3-3 1.5L15 20z'),
  chevron: icon('M15 6l-6 6 6 6'),
  box: icon('M5 5h14v14H5z'),
  folder: icon('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
}
export const TOOL_ICON_NAMES: readonly string[] = Object.keys(TOOL_ICONS).filter((k) => k !== 'chevron')

/**
 * 腳本在 cast 寫的 tool(一顆按鈕):label 按鈕的文字(展開時顯示、也是無障礙名稱)、icon 圖示名稱(預設 box)、bar:false 不畫按鈕(只讓演員能被別的動作開)、
 * pane:這顆按鈕開關演員的哪一個分頁/面板(演員自己處理,例如 env-tabs 的 float 分頁);沒寫 = 開關整位演員的面板(舞台改排位,layout.place 的 panel 版位)。
 * when:基底畫面(舞台上)看得到這個 CSS 選擇器 → 按鈕呼吸提示(輪到用它);show:看得到才顯示按鈕(沒寫一直顯示);panelShow:看得到才畫面板(沒寫跟 show 一樣)
 */
export type ToolSpec = { label?: string; icon?: string; bar?: boolean; pane?: string; when?: string; show?: string; panelShow?: string }
export const TOOL_FIELDS = ['label', 'icon', 'bar', 'pane', 'when', 'show', 'panelShow']
const TOOL_SELECTORS = ['when', 'show', 'panelShow']

/** 演員定義的預設按鈕(Actor.toolbar):label、icon、press 是按下去時交給演員的 press 名稱(演員自己決定開或關) */
export type ToolDefault = { label: string; icon: string; press: string }

function checkOne(id: string, spec: unknown, where: string, inList: boolean): ToolSpec {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error(`cast「${id}」的 ${where} 要寫成物件(例如 { "label": "編輯器", "icon": "code" })`)
  const out: ToolSpec = {}
  for (const [k, v] of Object.entries(spec as Record<string, unknown>)) {
    if (!TOOL_FIELDS.includes(k)) throw new Error(`cast「${id}」的 ${where} 不認得「${k}」(只有 ${TOOL_FIELDS.join('、')})`)
    if (k === 'label') {
      if (typeof v !== 'string' || !v.trim()) throw new Error(`cast「${id}」的 ${where}.label 要寫文字`)
      out.label = v
    } else if (k === 'icon') {
      if (typeof v !== 'string' || !(TOOL_ICON_NAMES as readonly string[]).includes(v)) throw new Error(`cast「${id}」的 ${where}.icon 要寫 ${TOOL_ICON_NAMES.join('、')} 其中一個`)
      out.icon = v
    } else if (k === 'bar') {
      if (typeof v !== 'boolean') throw new Error(`cast「${id}」的 ${where}.bar 要寫 true 或 false`)
      out.bar = v
    } else if (k === 'pane') {
      if (typeof v !== 'string' || !/^[A-Za-z0-9_-]+$/.test(v)) throw new Error(`cast「${id}」的 ${where}.pane 要寫演員的分頁/面板代號(英數、底線、連字號)`)
      out.pane = v
    } else if (TOOL_SELECTORS.includes(k)) {
      if (typeof v !== 'string' || !v.trim()) throw new Error(`cast「${id}」的 ${where}.${k} 要寫 CSS 選擇器(字串)`)
      out[k as 'when'] = v
    }
  }
  if (inList) {
    if (!out.pane) throw new Error(`cast「${id}」的 ${where} 要寫 pane(清單裡每顆按鈕開關演員的哪個分頁/面板)`)
    if (!out.label) throw new Error(`cast「${id}」的 ${where} 要寫 label(清單裡每顆按鈕都要有文字)`)
  }
  return out
}

/**
 * 檢查 cast.<代號>.tool 的寫法:false(關掉預設按鈕)、一顆按鈕(物件)、或多顆按鈕(清單,每顆要有 label 與 pane,pane 不重複);壞了丟出說明。
 * 一顆按鈕可以寫 pane(只有一個分頁/面板的演員)
 */
export function checkToolSpec(id: string, spec: unknown): ToolSpec | ToolSpec[] | false {
  if (spec === false) return false
  if (Array.isArray(spec)) {
    if (!spec.length) throw new Error(`cast「${id}」的 tool 清單不能是空的(不要按鈕寫 false)`)
    const list = spec.map((x, i) => checkOne(id, x, `tool[${i}]`, true))
    const seen = new Set<string>()
    for (const t of list) {
      if (seen.has(t.pane as string)) throw new Error(`cast「${id}」的 tool 清單 pane「${t.pane}」重複`)
      seen.add(t.pane as string)
    }
    return list
  }
  if (!spec || typeof spec !== 'object') throw new Error(`cast「${id}」的 tool 要寫成物件(例如 { "label": "編輯器", "icon": "code" })、物件清單(多顆按鈕)或 false(關掉預設按鈕)`)
  return checkOne(id, spec, 'tool', false)
}

/** 工具列上的一顆按鈕(已解析) */
export type ToolItem = {
  /** 演員(cast)代號 */
  id: string
  /** 按鈕的唯一代號:沒寫 pane 就是演員代號,寫了是「演員代號#pane」(一位演員可以有好幾顆) */
  key: string
  label: string
  icon: string
  /** 演員自己處理的按鈕:按下去交給演員的 press(名稱);沒有就是舞台直接改排位 */
  press?: string
  /** 這顆按鈕開關演員的哪個分頁/面板(演員自己處理:press 名稱是 tool:pane:<pane>) */
  pane?: string
  /** bar:false = 不畫按鈕 */
  bar: boolean
  when?: string
  show?: string
  panelShow?: string
}

/** 分頁/面板按鈕按下去交給演員的 press 名稱,與反查 */
export const panePress = (pane: string): string => `tool:pane:${pane}`
export const paneOf = (name: string): string | null => (name.startsWith('tool:pane:') ? name.slice('tool:pane:'.length) : null)

/** 按鈕的 data-t(點擊走一般的自由操作):演員自己處理的用演員給的名稱,舞台處理的用 bar:tool:<代號> */
export const toolPressName = (item: Pick<ToolItem, 'id' | 'press'>): string => item.press ?? `bar:tool:${item.id}`
/** 舞台處理的按鈕名稱 → 演員代號(不是舞台的名稱回 null) */
export const toolIdOf = (name: string): string | null => (name.startsWith('bar:tool:') ? name.slice('bar:tool:'.length) : null)

/**
 * 演員表 → 工具列按鈕(順序 = cast 順序,同一位演員的清單照寫的順序)。defaults:演員代號 → 演員定義的預設按鈕(沒有的不寫);
 * 寫了 tool 物件就蓋過預設;tool 清單 = 多顆(每顆一個 pane,不用預設);tool: false 關掉;沒寫 tool 又沒有預設的演員沒有按鈕
 */
export function resolveTools(order: readonly string[], entries: Record<string, { tool?: ToolSpec | ToolSpec[] | false }>, defaults: Record<string, ToolDefault | undefined>): ToolItem[] {
  const items: ToolItem[] = []
  for (const id of order) {
    const spec = entries[id]?.tool
    if (spec === false) continue
    if (Array.isArray(spec)) {
      for (const t of spec) items.push({ id, key: `${id}#${t.pane}`, label: t.label ?? t.pane ?? id, icon: t.icon ?? 'box', press: panePress(t.pane as string), pane: t.pane, bar: t.bar ?? true, when: t.when, show: t.show, panelShow: t.panelShow })
      continue
    }
    const def = defaults[id]
    if (!spec && !def) continue
    items.push({
      id,
      key: spec?.pane ? `${id}#${spec.pane}` : id,
      label: spec?.label ?? def?.label ?? id,
      icon: spec?.icon ?? def?.icon ?? 'box',
      press: spec?.pane ? panePress(spec.pane) : def?.press,
      pane: spec?.pane,
      bar: spec?.bar ?? true,
      when: spec?.when,
      show: spec?.show,
      panelShow: spec?.panelShow,
    })
  }
  return items
}

/** 演員回報的工具狀態(ActorInstance.toolState) */
export type ToolState = {
  /** 面板現在開著 */
  open: boolean
  /** 用過了(開過、聊過):layout.toolbar 為 "used" 時,有任何一位用過才顯示工具列 */
  used?: boolean
  /** 輪到用它(呼吸提示) */
  attend?: boolean
  /** 有新訊息的小圓點 */
  dot?: boolean
}

/** 這一格工具列的畫法 */
export type ToolbarModel = {
  /** 整條藏起來(位置照留) */
  hidden: boolean
  /**
   * id 是按鈕的 key;docked:這位演員現在停靠在 dock 版位(按鈕標綠色、不可點,放開只由腳本的排位步驟);
   * panelHidden:面板現在不該畫(panelShow/show 的選擇器基底畫面看不到);closable:面板是浮動在 panel 版位上、開著(舞台在面板外框畫 ✕)
   */
  buttons: { id: string; hidden: boolean; open: boolean; attend: boolean; dot: boolean; docked: boolean; panelHidden: boolean; closable: boolean }[]
}

/**
 * 這一格工具列長什麼樣。
 * mode:layout.toolbar(互動期間舞台一律給 true);shown(t):這位演員現在看不看得到(出場/退場、排位 show);
 * state(t):演員自己回報的狀態(沒有 toolState 的演員回 null,由 placed 決定開關);placed(t):舞台依排位算的「面板開著」;
 * docked(t):排位在 dock 版位(停靠中一定算開著);panel(t):排位在 panel 版位(✕ 只畫在浮動面板上);
 * seen(selector, t):基底畫面看得到這個 CSS 選擇器(按鈕 t 的 when、show、panelShow 用)
 */
export function toolbarModel(
  items: readonly ToolItem[],
  ctx: {
    mode: boolean | 'used'
    shown: (t: ToolItem) => boolean
    state: (t: ToolItem) => ToolState | null
    placed: (t: ToolItem) => boolean
    docked: (t: ToolItem) => boolean
    panel?: (t: ToolItem) => boolean
    seen?: (selector: string, t: ToolItem) => boolean
  },
): ToolbarModel {
  const seen = ctx.seen ?? ((): boolean => true)
  const buttons = items.map((t) => {
    const st = ctx.state(t)
    const hidden = !t.bar || !ctx.shown(t) || (!!t.show && !seen(t.show, t))
    const docked = !hidden && ctx.docked(t)
    const open = docked || (st ? st.open : ctx.placed(t))
    const panelSel = t.panelShow ?? t.show
    const panelHidden = !!panelSel && !seen(panelSel, t)
    const attend = !open && (!!st?.attend || (!!t.when && !hidden && seen(t.when, t)))
    const closable = open && !docked && !hidden && !panelHidden && !!ctx.panel?.(t)
    return { id: t.key, hidden, open, attend, dot: !!st?.dot, docked, panelHidden, closable, used: open || !!st?.used }
  })
  const visible = buttons.filter((b) => !b.hidden)
  const used = visible.some((b) => b.used)
  const hidden = visible.length === 0 || ctx.mode === false || (ctx.mode === 'used' && !used)
  return { hidden, buttons: buttons.map(({ used: _used, ...b }) => b) }
}

/** 這位演員整個排在 base 版位且看得到(他現在就是主畫面):工具列按鈕比照停靠,綠色、不可關 */
export function atBase(place: Record<string, { slot?: string; show?: boolean } | undefined>, id: string, shown: boolean): boolean {
  return place[id]?.slot === 'base' && (place[id]?.show ?? shown)
}

/** 「停靠」的版位:演員被排進這些版位 = 停靠;panel(浮動面板區,工具列按鈕開的面板)與 x/y/w/h 矩形 = 浮動;沒有排位 = 演員自己的預設位置,算浮動 */
export const DOCKED_SLOTS: readonly string[] = ['dock', 'rail', 'overlay', 'full']

/**
 * 排位表裡這位演員(或他的某一層)現在停靠在 dock/rail/overlay/full 版位且看得到(整位演員排在 base 另見 atBase);shown 是他沒寫 show 時的出場狀態。
 * 純函式:只看目前生效的排位,與事件歷史無關
 */
export function dockedIn(place: Record<string, { slot?: string; show?: boolean } | undefined>, id: string, shown: boolean): boolean {
  return Object.entries(place).some(([ref, p]) => ref.split(':')[0] === id && !!p?.slot && DOCKED_SLOTS.includes(p.slot) && (p.show ?? shown))
}

/** 按鈕在工具列上的視覺/無障礙狀態,優先順序:docked(綠色,蓋過 open/attend)> open > attend;dot 獨立疊加。title 與 aria-label 是顏色以外的線索 */
export function toolButtonLook(label: string, b: { docked: boolean; open: boolean; attend: boolean }, atBaseNow: boolean): { state: 'docked' | 'open' | 'attend' | 'idle'; title: string; ariaLabel: string } {
  const state = b.docked ? 'docked' : b.open ? 'open' : b.attend ? 'attend' : 'idle'
  const title = b.docked ? (atBaseNow ? '停靠中(目前是主畫面,無法關閉)' : '停靠中') : ''
  return { state, title, ariaLabel: b.docked ? `${label}(停靠中)` : label }
}

/** 學員按舞台處理的按鈕(bar:tool:<代號>)要演的步驟:開 = 排進 panel 版位並顯示,關 = 隱藏;open 是現在開著沒。
 *  toolToggle 記著這一步是學員的開關:演出(react)時才據此記下學員開了哪些面板,被擋下沒演的操作不留痕跡 */
export type ToggleStep = { layout: { place: Record<string, { slot: 'panel'; show: boolean; z: number }> }; toolToggle: string }
/** 一個演員動作步驟碰的是哪個 pane(env-tabs 的 pane 切換與 env 指定的分頁);看不出來是 undefined */
export function paneOfStep(step: unknown): string | undefined {
  const s = step as { pane?: unknown; env?: unknown } | null
  if (typeof s?.pane === 'string') return s.pane
  return typeof s?.env === 'string' ? s.env : undefined
}

export function toggleSteps(id: string, open: boolean): ToggleStep[] {
  return [{ layout: { place: { [id]: { slot: 'panel', show: !open, z: 6 } } }, toolToggle: id }]
}
/** 一個步驟如果是學員的工具開關,回傳(代號、開成怎樣);不是回 null */
export function toggledTool(step: unknown): { id: string; open: boolean } | null {
  const s = step as { toolToggle?: unknown; layout?: { place?: Record<string, { show?: boolean } | null> } } | null
  if (!s || typeof s.toolToggle !== 'string') return null
  return { id: s.toolToggle, open: s.layout?.place?.[s.toolToggle]?.show === true }
}

/** 浮動工具面板的 ✕(舞台畫在面板外框,放進演員外框裡跟著面板走):按下去和按工具列上同一顆一樣 */
export const closeHtml = (id: string): string => `<span class="slot st-tool st-close-wrap" data-cast="${escHtml(id)}" data-free data-tool-wrap><button type="button" class="st-close" data-t="${escHtml(toolPressName({ id }))}" aria-label="收合" hidden>✕</button></span>`

const escHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/**
 * 工具列的 HTML:展開/收合鈕加上每個按鈕。每顆按鈕包在 .slot[data-cast][data-free](display: contents,不佔版面)裡,
 * 這樣學員點它和點演員身上的 data-t 走同一條路(自由操作、互動頁的 press 都靠最近的 .slot 找演員)
 */
export function toolbarHtml(items: readonly ToolItem[]): string {
  const toggle = `<button type="button" class="af-tool af-bar-toggle" aria-expanded="false" aria-label="展開工具列">${TOOL_ICONS.chevron}<span>收合</span></button>`
  const buttons = items
    .map((t) => {
      const fab = t.press === 'af:open' ? ' af-fab' : ''
      return `<span class="slot st-tool" data-cast="${escHtml(t.id)}" data-free data-tool-wrap><button type="button" class="af-tool${fab}" data-tool="${escHtml(t.key)}" data-t="${escHtml(toolPressName(t))}" aria-expanded="false" aria-label="${escHtml(t.label)}">${TOOL_ICONS[t.icon] ?? TOOL_ICONS.box}<span>${escHtml(t.label)}</span><i class="af-dot" hidden></i></button></span>`
    })
    .join('')
  return toggle + buttons
}

/** 某顆按鈕的演員在不在場:自己回報工具狀態的演員(ai-assistant)看排位的 show、沒寫就看出場/退場;內容演員平常藏著,按鈕就是用來打開它的,一直都在 */
export function toolShown(hasToolState: boolean, placeShow: boolean | undefined, actorShown: boolean): boolean {
  return hasToolState ? (placeShow ?? actorShown) : true
}

/**
 * 整條工具列最後藏不藏(純函式):
 * - modelHidden:toolbarModel 算出的(layout.toolbar 為 false、"used" 還沒用到、沒有可顯示的按鈕);
 * - 互動頁靜態演員層(staticLayerPresent,目前這一段的)存在時由靜態層負責:不是靜態層的舞台(影片舞台)一律不畫。
 */
export function toolbarHidden(modelHidden: boolean, isStaticLayer: boolean, staticLayerPresent: boolean): boolean {
  return modelHidden || (!isStaticLayer && staticLayerPresent)
}
