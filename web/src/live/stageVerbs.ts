// stageVerbs.ts — 舞台自己的動詞登記表(單一來源)。新增舞台動詞:在 STAGE_VERBS 加一筆,再補型別(types.ts 的 StageStep)與實際行為。
//
// scripts/ 底下的 .mjs 也直接 import 這支(node 去型別),所以不要 import 其他模組,只用可直接抹除的 TS 語法。
// 改了 fields / openFields / actor 之後要重跑 node web/scripts/gen-interface-spec.mjs(後端的 spec.json 由這裡產生)。
//
// 執行順序彼此相依的部分(renderAt 裡的 layout / yield / spotlight、show / hide 的可見性)仍寫在各自的程式裡,這裡只宣告資料。

export type StageVerb = {
  /** 這一步除了動詞本身與共通欄位(narration、ms…)之外可帶的欄位(腳本檢查用) */
  fields: readonly string[]
  /** true = 欄位多且雜或轉給演員,腳本檢查不查不認得的欄位 */
  openFields?: boolean
  /** 預設長度(毫秒);'value' = 就是這個動詞的值(wait) */
  ms: number | 'value'
  /** 這一步之後的預設停頓(毫秒) */
  pause: number
  /** 旁白講不完時直接延長這一步(否則補停頓) */
  stretch?: boolean
  /** camera: "auto" 且沒寫 focus 時的鏡頭:'target' 推近動詞的值、'overview' 拉回全景;不寫 = 鏡頭不動 */
  camera?: 'target' | 'overview'
  /**
   * 值可以是演員代號(這一步屬於那位演員),以及怎麼影響演員狀態:
   * 'presence' 出場退場,可順便帶一個該演員的動作;'keep' 狀態原樣帶過;'skip' 完全不碰狀態
   */
  actor?: 'presence' | 'keep' | 'skip'
  /** 靜態演員層(互動時畫在舞台外的那一份,staticScript)是否保留 */
  keepInStatic: boolean
  /** 大段重設(reset)時沿用到下一段(demoEngine.stageCarry) */
  carry?: boolean
  /** 可以寫在觸發式回應(stage.react、demo[].do[])裡 */
  inResponse?: boolean
}

// 順序有意義:一個步驟同時寫了兩個舞台動詞時,排前面的算數
export const STAGE_VERBS = {
  card: { fields: ['eyebrow', 'sub', 'fx'], ms: 3000, pause: 250, stretch: true, camera: 'overview', keepInStatic: false },
  callout: { fields: ['text'], ms: 3000, pause: 250, stretch: true, camera: 'target', keepInStatic: false },
  show: { fields: [], openFields: true, ms: 700, pause: 250, stretch: true, camera: 'overview', actor: 'presence', keepInStatic: true },
  hide: { fields: [], openFields: true, ms: 400, pause: 250, actor: 'presence', keepInStatic: true },
  move: { fields: ['to'], ms: 900, pause: 250, camera: 'overview', actor: 'keep', keepInStatic: false },
  checkpoint: { fields: ['body', 'options'], openFields: true, ms: 400, pause: 250, keepInStatic: false },
  wait: { fields: [], ms: 'value', pause: 250, keepInStatic: false },
  parts: { fields: ['set'], ms: 1, pause: 0, actor: 'skip', keepInStatic: true },
  layout: { fields: [], ms: 1, pause: 0, keepInStatic: true, carry: true, inResponse: true },
  spotlight: { fields: [], ms: 1, pause: 0, keepInStatic: true, carry: true, inResponse: true },
  // 換佈景;ms 是交叉淡化的長度。mid: true = 不佔時間,等到下一步的中點直接換(翻頁白幕最濃時)
  scenery: { fields: ['mid'], ms: 800, pause: 250, keepInStatic: true, carry: true, inResponse: true },
} as const satisfies Record<string, StageVerb>

export type StageKind = keyof typeof STAGE_VERBS
type KindsWith<P> = { [K in StageKind]: (typeof STAGE_VERBS)[K] extends P ? K : never }[StageKind]
export type CarryKind = KindsWith<{ carry: true }>
export type ResponseKind = KindsWith<{ inResponse: true }>

export const STAGE_KINDS = Object.keys(STAGE_VERBS) as StageKind[]

/** 查登記表;不是舞台動詞(演員的動作)回傳 undefined */
export const stageVerb = (kind: string): StageVerb | undefined => (Object.hasOwn(STAGE_VERBS, kind) ? STAGE_VERBS[kind as StageKind] : undefined)

const kindsWhere = (pick: (v: StageVerb) => unknown): StageKind[] => STAGE_KINDS.filter((k) => pick(STAGE_VERBS[k]))
export const ACTOR_KINDS = kindsWhere((v) => v.actor)
export const PRESENCE_KINDS = kindsWhere((v) => v.actor === 'presence')
export const OPEN_FIELD_KINDS = kindsWhere((v) => v.openFields)
export const STATIC_DROPPED_KINDS = kindsWhere((v) => !v.keepInStatic)
export const CARRY_KINDS = kindsWhere((v) => v.carry) as CarryKind[]
export const RESPONSE_KINDS = kindsWhere((v) => v.inResponse) as ResponseKind[]
export const isResponseKind = (kind: StageKind): kind is ResponseKind => stageVerb(kind)?.inResponse === true
