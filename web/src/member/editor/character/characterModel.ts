// 角色(svg 演員用 define 定義的圖形樣板)的唯讀整理:掃描腳本、數部件、概估範圍。不修改腳本。
export interface ScriptLike {
  cast?: Record<string, { actor?: string; props?: unknown }>
  steps?: unknown[]
}

export interface CharacterDef {
  name: string
  /** 定義在第幾步(0 起算) */
  stepIndex: number
  /** 原樣引用腳本裡的形狀清單,不複製、不修改 */
  shapes: unknown[]
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** 掃描所有步驟的 define(每步可有多個名稱);同名重複定義時都列出(之後的覆蓋之前的) */
export function listCharacters(script: ScriptLike | null | undefined): CharacterDef[] {
  const out: CharacterDef[] = []
  const steps = script?.steps ?? []
  steps.forEach((s, i) => {
    if (!isObj(s) || !isObj(s.define)) return
    for (const [name, shapes] of Object.entries(s.define)) {
      if (Array.isArray(shapes)) out.push({ name, stepIndex: i, shapes })
    }
  })
  return out
}

/** 遞迴(含 group)收集有 id 的部件 id */
export function partIds(shapes: unknown): string[] {
  const out: string[] = []
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!isObj(v)) return
    if (typeof v.id === 'string' && v.id) out.push(v.id)
    for (const key of ['children', 'shapes', 'items']) if (Array.isArray(v[key])) walk(v[key])
  }
  walk(shapes)
  return out
}

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** 概估部件範圍(不含旋轉與群組縮放;path 只抓座標數字);估不出來回傳 null */
export function estimateBox(shapes: unknown): Box | null {
  let b: Box | null = null
  const add = (x: number, y: number): void => {
    b = b ? { x0: Math.min(b.x0, x), y0: Math.min(b.y0, y), x1: Math.max(b.x1, x), y1: Math.max(b.y1, y) } : { x0: x, y0: y, x1: x, y1: y }
  }
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!isObj(v)) return
    const dx = num(v.tx) ?? 0
    const dy = num(v.ty) ?? 0
    switch (v.type) {
      case 'rect': {
        const x = num(v.x), y = num(v.y), w = num(v.w), h = num(v.h)
        if (x != null && y != null && w != null && h != null) (add(x + dx, y + dy), add(x + w + dx, y + h + dy))
        break
      }
      case 'circle': {
        const cx = num(v.cx), cy = num(v.cy), r = num(v.r)
        if (cx != null && cy != null && r != null) (add(cx - r + dx, cy - r + dy), add(cx + r + dx, cy + r + dy))
        break
      }
      case 'ellipse': {
        const cx = num(v.cx), cy = num(v.cy), rx = num(v.rx), ry = num(v.ry)
        if (cx != null && cy != null && rx != null && ry != null) (add(cx - rx + dx, cy - ry + dy), add(cx + rx + dx, cy + ry + dy))
        break
      }
      case 'line': {
        const x1 = num(v.x1), y1 = num(v.y1), x2 = num(v.x2), y2 = num(v.y2)
        if (x1 != null && y1 != null && x2 != null && y2 != null) (add(x1 + dx, y1 + dy), add(x2 + dx, y2 + dy))
        break
      }
      case 'polygon':
      case 'path': {
        const raw = typeof v.points === 'string' ? v.points : typeof v.d === 'string' ? v.d : ''
        // path 有相對座標或弧線指令時數字不是座標,放棄估計這個部件
        if (v.type === 'path' && /[a-zA-Z]/.test(raw.replace(/[MLHVCSQTZ]/g, '').replace(/e/gi, ''))) break
        if (v.type === 'path' && /[HVA]/.test(raw)) break
        const ns = (raw.match(/-?\d*\.?\d+(?:e[+-]?\d+)?/gi) ?? []).map(Number)
        for (let i = 0; i + 1 < ns.length; i += 2) add(ns[i] + dx, ns[i + 1] + dy)
        break
      }
      case 'text': {
        const x = num(v.x), y = num(v.y), size = num(v.size) ?? 16
        if (x != null && y != null) (add(x + dx, y + dy - size), add(x + dx + size * 2, y + dy))
        break
      }
    }
  }
  walk(shapes)
  return b
}

export interface Placement {
  tx: number
  ty: number
  scale: number
}

/** 把角色放到 viewBox 中央並縮到佔 75%;估不出來就 scale 1、不平移 */
export function fitPlacement(shapes: unknown, viewBox: [number, number, number, number]): Placement {
  const box = estimateBox(shapes)
  if (!box) return { tx: 0, ty: 0, scale: 1 }
  const w = box.x1 - box.x0
  const h = box.y1 - box.y0
  if (w <= 0 && h <= 0) return { tx: 0, ty: 0, scale: 1 }
  const scale = Math.min(w > 0 ? (viewBox[2] * 0.75) / w : Infinity, h > 0 ? (viewBox[3] * 0.75) / h : Infinity)
  // 群組的 origin 預設是 center,縮放以範圍中心為準,所以平移 = 畫面中心 − 範圍中心
  return {
    tx: viewBox[0] + viewBox[2] / 2 - (box.x0 + box.x1) / 2,
    ty: viewBox[1] + viewBox[3] / 2 - (box.y0 + box.y1) / 2,
    scale: Number.isFinite(scale) ? Math.min(scale, 20) : 1,
  }
}

/** 腳本裡用 use 放這個角色的實例 id(依出現順序,去重) */
export function instancesOf(script: ScriptLike | null | undefined, name: string): string[] {
  const out: string[] = []
  const seen = (id: string): void => {
    if (!out.includes(id)) out.push(id)
  }
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!isObj(v)) return
    if (v.type === 'use' && v.ref === name && typeof v.id === 'string') seen(v.id)
  }
  for (const s of script?.steps ?? []) if (isObj(s)) walk(s.draw)
  for (const c of Object.values(script?.cast ?? {})) if (isObj(c.props)) walk(c.props.shapes)
  return out
}

const belongs = (key: string, inst: string): boolean => key === inst || key.startsWith(`${inst}.`)

/** 與這個實例相關的動作步驟(draw 放置、tween、snap,依序);別的演員、別的形狀的部分都濾掉 */
export function actionsFor(script: ScriptLike | null | undefined, inst: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  for (const s of script?.steps ?? []) {
    if (!isObj(s)) continue
    const keep: Record<string, unknown> = {}
    if (Array.isArray(s.draw) || isObj(s.draw)) {
      const list = (Array.isArray(s.draw) ? s.draw : [s.draw]).filter((x) => isObj(x) && typeof x.id === 'string' && belongs(x.id, inst))
      if (list.length) keep.draw = list
    }
    for (const k of ['tween', 'snap'] as const) {
      if (!isObj(s[k])) continue
      const pick = Object.fromEntries(Object.entries(s[k] as Record<string, unknown>).filter(([id]) => belongs(id, inst)))
      if (Object.keys(pick).length) keep[k] = pick
    }
    if (!Object.keys(keep).length) continue
    if (typeof s.ms === 'number') keep.ms = s.ms
    if (typeof s.ease === 'string') keep.ease = s.ease
    out.push(keep)
  }
  return out
}
