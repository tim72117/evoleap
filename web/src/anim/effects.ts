// 漫畫效果(驚嘆號、生氣符號、淚滴、問號、落地灰塵)與音效事件。
import { actionEnd, steps, strideOf, walkDistance } from './motion.ts'
import { LANDING, TAKEOFF } from './lively.ts'
import { partId } from './rig.ts'
import { characterOf, solveActor } from './render.ts'
import type { Scene, SceneActor } from './types.ts'

const INK = '#2b2b3a'
const f = (n: number): string => (Math.round(n * 100) / 100).toString()
const pop = (t: number): number => (t < 160 ? (t / 160) * 1.3 : t < 260 ? 1.3 - ((t - 160) / 100) * 0.3 : 1)

export function effectsSvg(scene: Scene, a: SceneActor, ms: number): string {
  let out = ''
  for (const q of a.actions ?? []) {
    if (q.do === 'jump') {
      const t = ms - q.at - q.dur * LANDING
      if (t < 0 || t > 380) continue
      const s = solveActor(scene, a, ms)
      const x = s.points.find((p) => p.part === partId(s.character, 'pelvis'))!.p[0]
      const p = t / 380
      out += `<g opacity="${f(1 - p)}" fill="#e8e2cf" stroke="#9b927a" stroke-width="3">${[-1, 1].map((d) => [0, 1, 2].map((i) => `<circle cx="${f(x + d * (30 + i * 34 + p * 80) * s.size)}" cy="${f(s.floor - (8 + i * 7 + p * 18) * s.size)}" r="${f((18 - i * 4) * (0.6 + p) * s.size)}"/>`).join('')).join('')}</g>`
      continue
    }
    if (q.do !== 'surprise' && q.do !== 'angry' && q.do !== 'sad' && q.do !== 'shrug') continue
    if (ms < q.at || ms >= actionEnd(q)) continue
    const t = ms - q.at
    const s = solveActor(scene, a, ms)
    const top = s.points.find((p) => p.part === partId(s.character, 'head') && p.kind === 'tip')!.p
    const k = s.size * pop(t)
    const at = (dx: number, dy: number, body: string): string => `<g transform="translate(${f(top[0] + dx * s.size)} ${f(top[1] + dy * s.size)}) scale(${f(k)})">${body}</g>`
    if (q.do === 'surprise') out += at(0, -46, `<path d="M-9 -40 L9 -40 L4 8 L-4 8 Z" fill="#f4c20d" stroke="${INK}" stroke-width="4"/><circle cy="26" r="8" fill="#f4c20d" stroke="${INK}" stroke-width="4"/><path d="M-60 -6 L-34 2 M60 -6 L34 2 M-42 -46 L-24 -26 M42 -46 L24 -26" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`)
    if (q.do === 'angry') out += at(70 * s.state.dir, 6, `<g fill="none" stroke="#d62828" stroke-width="9" stroke-linecap="round"><path d="M-24 -8 Q-8 -8 -8 -24 M8 -24 Q8 -8 24 -8 M24 8 Q8 8 8 24 M-8 24 Q-8 8 -24 8"/></g>`)
    if (q.do === 'sad') out += at(-78 * s.state.dir, 40 + ((t % 700) / 700) * 34, `<path d="M0 -22 Q16 4 14 12 A14 14 0 0 1 -14 12 Q-16 4 0 -22 Z" fill="#7cc6fe" stroke="${INK}" stroke-width="3"/>`)
    if (q.do === 'shrug') out += at(10, -38, `<text text-anchor="middle" font-size="84" font-weight="bold" font-family="sans-serif" fill="#f4c20d" stroke="${INK}" stroke-width="4">?</text>`)
  }
  return out
}

export interface Sfx {
  at: number
  kind: 'step' | 'whoosh' | 'thud' | 'pop' | 'blip' | 'low'
}

export function sfxEvents(scene: Scene): Sfx[] {
  const out: Sfx[] = []
  for (const a of scene.actors) {
    for (const q of a.actions ?? []) {
      if (q.do === 'walk') {
        const { n } = steps(walkDistance(a, q), a.scale ?? 1, strideOf(characterOf(scene, a)))
        if (walkDistance(a, q) > 0) for (let i = 1; i <= n; i++) out.push({ at: q.at + (q.dur * i) / n, kind: 'step' })
      } else if (q.do === 'jump') out.push({ at: q.at + q.dur * TAKEOFF, kind: 'whoosh' }, { at: q.at + q.dur * LANDING, kind: 'thud' })
      else if (q.do === 'surprise') out.push({ at: q.at + 80, kind: 'pop' })
      else if (q.do === 'angry' || q.do === 'sad') out.push({ at: q.at + 80, kind: 'low' })
      else if (q.do === 'talk') for (let t = 0; t < q.dur; t += 140) out.push({ at: q.at + t, kind: 'blip' })
    }
  }
  return out.sort((p, q) => p.at - q.at)
}
