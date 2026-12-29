// MCP 正在製作的呼吸燈:判斷「哪個部分被外部(MCP)改了」與元件讀取用的 hook。
// 狀態在 editorStore.mcpActivity(key → 結束時間)。key:面板用分頁代號(script/scenes/project/assets/inspector/lab/ai…)、
// 'timeline'(時間軸)、'switcher'(頂列專案切換器)、'style'(風格按鈕)、`step:${索引}`(單一步驟)。
import { useEffect, useState } from 'react'
import type { StageScript } from '../../live/stage'
import { useEditor } from './editorStore'
import styles from './mcpGlow.module.css'

/** 最後一次相關變更後,呼吸燈再亮多久(毫秒);之後 FADE_MS 淡出 */
export const GLOW_MS = 3000
export const FADE_MS = 500

export const PART_LABELS: Record<string, string> = {
  timeline: '時間軸', script: '腳本', inspector: '屬性', scenes: '場景', assets: '素材庫', project: '影片設定', lab: '角色', switcher: '專案', style: '風格',
}

/** 目前還在亮的部位中文名稱(AI·MCP 面板與頂列提示用) */
export function activeParts(act: Record<string, number>, now = Date.now()): string[] {
  const out: string[] = []
  const steps: number[] = []
  for (const [k, until] of Object.entries(act)) {
    if (until <= now) continue
    if (k.startsWith('step:')) steps.push(Number(k.slice(5)) + 1)
    else if (PART_LABELS[k]) out.push(PART_LABELS[k])
  }
  if (steps.length) out.unshift(steps.length > 3 ? `步驟 ${Math.min(...steps)}–${Math.max(...steps)}` : `步驟 ${steps.sort((a, b) => a - b).join('、')}`)
  return out
}

type Rec = Record<string, unknown>
const json = (v: unknown) => JSON.stringify(v)

/** 前後兩版腳本、素材差在哪些部位(key 清單)。步驟用共同前後綴找出被改的區段。 */
export function touchedKeys(prev: StageScript, next: StageScript, prevAssets: Rec, assets: Rec): string[] {
  const keys = new Set<string>()
  const a = (prev.steps ?? []) as unknown[]
  const b = (next.steps ?? []) as unknown[]
  let p = 0
  while (p < a.length && p < b.length && json(a[p]) === json(b[p])) p++
  let s = 0
  while (s < a.length - p && s < b.length - p && json(a[a.length - 1 - s]) === json(b[b.length - 1 - s])) s++
  const lo = p
  const hi = b.length - s // 新腳本被改的區段 [lo, hi)
  const changed = hi - lo
  const nonStep = (sc: StageScript) => json({ ...(sc as unknown as Rec), steps: null })
  if (changed > 0 || a.length !== b.length) {
    keys.add('timeline')
    keys.add('script')
    if (changed >= Math.max(4, Math.ceil(b.length * 0.6))) {
      // 幾乎整份重寫(live_set_script):整體亮,不逐步亮
    } else {
      for (let i = lo; i < hi && i < lo + 40; i++) keys.add(`step:${i}`)
      keys.add('inspector')
    }
  } else if (nonStep(prev) !== nonStep(next)) {
    keys.add('timeline')
    keys.add('script')
  }
  if (json(prevAssets) !== json(assets)) keys.add('assets')
  return [...keys]
}

/** 讀某個部位的呼吸燈 class:亮 → glow(inset 版用 glowIn)、剛結束 → 淡出、否則空字串 */
export function useMcpGlow(key: string, inset = false): string {
  const until = useEditor((s) => s.mcpActivity[key] ?? 0)
  const [, tick] = useState(0)
  useEffect(() => {
    const now = Date.now()
    if (until + FADE_MS <= now) return
    const ids = [window.setTimeout(() => tick((x) => x + 1), Math.max(0, until - now) + 20), window.setTimeout(() => tick((x) => x + 1), Math.max(0, until + FADE_MS - now) + 20)]
    return () => ids.forEach(clearTimeout)
  }, [until])
  const now = Date.now()
  if (until > now) return inset ? styles.glowIn : styles.glow
  if (until + FADE_MS > now) return inset ? styles.fadeIn : styles.fade
  return ''
}

/** 目前在亮的部位名稱(會在到期時重繪) */
export function useMcpParts(): string[] {
  const act = useEditor((s) => s.mcpActivity)
  const [, tick] = useState(0)
  const last = Math.max(0, ...Object.values(act))
  useEffect(() => {
    const d = last - Date.now()
    if (d <= 0) return
    const id = window.setTimeout(() => tick((x) => x + 1), d + 20)
    return () => clearTimeout(id)
  }, [last])
  return activeParts(act)
}
