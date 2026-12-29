// 曲線圖 + 攝影表:每個通道一列(橫軸時間、實線 = 值、虛線 = 速度、菱形 = 關鍵影格),下面是攝影表。
// 值直接取 actorState 算出來的姿勢,所以看到的就是畫出來的(包含走路、呼吸、次要動作)。
import { canonical, curvesFromKeys, movingSpan, splitChannel, type CurvesAction } from './curves.ts'
import { actorState, placeAt } from './motion.ts'
import { keyToPart } from './rig.ts'
import { characterOf, groundOf } from './render.ts'
import type { Channel, Scene, SceneActor } from './types.ts'

export interface GraphOpts {
  actor?: string
  /** actions[] 的索引;省略 = 這個角色所有 curves / keys 動作 */
  action?: number
  /** 要畫的通道;省略 = 動作裡有的通道。沒有 curves 的動作(走路、揮手)要自己指定 */
  channels?: string[]
  from?: number
  to?: number
  /** 畫速度虛線,預設畫 */
  speed?: boolean
}

const SAMPLE = 10
const LEFT = 250
const PLOT = 1300
const ROW = 130
const DOPE = 30
const COLORS = ['#1d4ed8', '#dc2626', '#15803d', '#9333ea', '#c2410c', '#0e7490', '#be185d', '#4d7c0f']
const f = (n: number): string => (Math.round(n * 10) / 10).toString()
const text = (x: number, y: number, body: string, size = 18, extra = ''): string => `<text x="${f(x)}" y="${f(y)}" font-size="${size}" font-family="monospace" fill="#223" ${extra}>${body}</text>`
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

export function graphActor(scene: Scene, id?: string): SceneActor {
  const a = scene.actors.find((x) => x.id === (id ?? scene.actors[0]!.id))
  if (!a) throw new Error(`沒有角色「${id}」(有:${scene.actors.map((x) => x.id).join('、')})`)
  return a
}

/** 角色有通道可看的動作(索引 + 通道) */
export function channelActions(scene: Scene, a: SceneActor, index?: number): { index: number; action: CurvesAction }[] {
  const c = characterOf(scene, a)
  return (a.actions ?? []).flatMap((q, i) => {
    if (index !== undefined && i !== index) return []
    return q.do === 'curves' ? [{ index: i, action: q }] : q.do === 'keys' ? [{ index: i, action: curvesFromKeys(c, q) }] : []
  })
}

/** 通道在每個取樣時間的實際值 */
export function sampleChannels(scene: Scene, a: SceneActor, names: string[], times: number[]): (number | string)[][] {
  const c = characterOf(scene, a)
  const states = times.map((t) => actorState(c, a, groundOf(scene), t, scene.lively !== false))
  return names.map((name) => {
    const { part, prop } = splitChannel(name)
    if (part === 'root') return states.map((s, i) => (prop === 'x' ? s.x - placeAt(a, times[i]!).x : -s.lift * s.scale) || 0)
    const id = keyToPart(c, part)
    if (!c.parts.some((p) => p.id === id)) throw new Error(`沒有部件「${part}」(有:${c.parts.map((p) => p.id).join('、')})`)
    return states.map((s) => s.pose[id]?.[prop] ?? (prop === 'variant' ? '' : prop === 'sx' || prop === 'sy' ? 1 : 0))
  })
}

export function graphSvg(scene: Scene, o: GraphOpts = {}): string {
  const a = graphActor(scene, o.actor)
  const c = characterOf(scene, a)
  const actions = channelActions(scene, a, o.action)
  const names = o.channels?.length ? o.channels : [...new Set(actions.flatMap((q) => Object.keys(q.action.channels).map((n) => canonical(c, n))))]
  if (!names.length) throw new Error(`角色「${a.id}」沒有 curves / keys 動作;用 channels 指定要看的通道,例如 armNear.rot、root.y`)
  // 每個通道在各段動作裡的定義(畫關鍵影格用)
  const defs = names.map((name) =>
    actions.flatMap((q) => Object.entries(q.action.channels).filter(([n]) => canonical(c, n) === canonical(c, name)).map(([n, ch]): { at: number; name: string; ch: Channel } => ({ at: q.action.at, name: n, ch }))),
  )
  const ends = defs.flat().map((d) => d.at + (d.ch.delay ?? 0) + Math.max(...d.ch.keys.map((k) => k.t)))
  const from = o.from ?? (defs.flat().length ? Math.max(0, Math.min(...defs.flat().map((d) => d.at)) - 100) : 0)
  const to = o.to ?? (ends.length ? Math.max(...ends) + 200 : scene.duration)
  if (!(to > from)) throw new Error('to 要大於 from')
  const step = Math.max(SAMPLE, Math.ceil((to - from) / PLOT))
  const times = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
  const values = sampleChannels(scene, a, names, times)
  const x = (t: number): number => LEFT + ((t - from) / (to - from)) * PLOT
  const inside = (t: number): boolean => t >= from && t <= to
  const tick = [50, 100, 200, 500, 1000, 2000, 5000].find((s) => (to - from) / s <= 14) ?? 10000
  const ticks = Array.from({ length: Math.floor(to / tick) - Math.ceil(from / tick) + 1 }, (_, i) => (Math.ceil(from / tick) + i) * tick)
  const grid = (top: number, h: number): string => ticks.map((t) => `<path d="M${f(x(t))} ${top}v${h}" stroke="#dde" stroke-width="1"/>`).join('')
  const diamond = (px: number, py: number, color: string, fill = color): string => `<path d="M${f(px)} ${f(py - 7)}l7 7l-7 7l-7 -7Z" fill="${fill}" stroke="${color}" stroke-width="2"/>`

  const rows = names.map((name, i) => {
    const top = 70 + i * ROW
    const color = COLORS[i % COLORS.length]!
    const list = values[i]!
    const numeric = list.every((v) => typeof v === 'number')
    const nums = numeric ? (list as number[]) : []
    const variants = numeric ? [] : [...new Set(list as string[])]
    const lo = numeric ? Math.min(...nums) : 0
    const hi = numeric ? Math.max(...nums) : Math.max(1, variants.length - 1)
    const flat = hi - lo < 1e-6
    const y = (v: number | string): number => top + ROW - 22 - ((typeof v === 'number' ? v - lo : variants.indexOf(v)) / (flat ? 1 : hi - lo)) * (ROW - 40)
    const line = times.map((t, j) => `${f(x(t))} ${f(y(list[j]!))}`).join(' L')
    let speed = ''
    let peak = ''
    if (o.speed !== false && numeric) {
      const v = nums.slice(1).map((n, j) => (Math.abs(n - nums[j]!) / step) * 1000)
      const max = Math.max(...v, 1e-9)
      if (max > 1e-6) {
        speed = `<path d="M${v.map((s, j) => `${f(x(times[j]! + step / 2))} ${f(top + ROW - 22 - (s / max) * (ROW - 40))}`).join(' L')}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".55"/>`
        peak = text(12, top + 92, `峰速 ${f(max)}/s`, 15)
      }
    }
    const marks = defs[i]!
      .map(({ at, ch }) => {
        const start = at + (ch.delay ?? 0)
        const wait = ch.delay && inside(start) ? `<rect x="${f(x(at))}" y="${top + 6}" width="${f(x(start) - x(at))}" height="${ROW - 16}" fill="${color}" opacity=".08"/>${text(x(at) + 4, top + 20, `+${ch.delay}ms`, 14)}` : ''
        const keys = ch.keys.filter((k) => inside(start + k.t)).map((k) => diamond(x(start + k.t), y(list[Math.max(0, Math.min(times.length - 1, Math.round((start + k.t - from) / step)))]!), color)).join('')
        return wait + keys
      })
      .join('')
    const range = numeric ? `${f(lo)} … ${f(hi)}` : esc(variants.map((v) => v || '預設').join(' / '))
    return `<rect x="${LEFT}" y="${top + 4}" width="${PLOT}" height="${ROW - 12}" fill="#fff" stroke="#ccd"/>${grid(top + 4, ROW - 12)}${marks}<path d="M${line}" fill="none" stroke="${color}" stroke-width="3"/>${speed}${text(12, top + 40, esc(name), 20, `font-weight="bold" style="fill:${color}"`)}${text(12, top + 66, range, 15)}${peak}`
  })

  const dopeTop = 90 + names.length * ROW
  const dope = names.map((name, i) => {
    const top = dopeTop + i * DOPE
    const color = COLORS[i % COLORS.length]!
    const bars = defs[i]!
      .map(({ at, name: own, ch }) => {
        const span = movingSpan(own, ch)
        const bar = span ? `<rect x="${f(x(at + span[0]))}" y="${top + 8}" width="${f(x(at + span[1]) - x(at + span[0]))}" height="${DOPE - 16}" rx="4" fill="${color}" opacity=".35"/>` : ''
        const start = at + (ch.delay ?? 0)
        return bar + ch.keys.filter((k) => inside(start + k.t)).map((k) => diamond(x(start + k.t), top + DOPE / 2, color)).join('')
      })
      .join('')
    return `<rect x="${LEFT}" y="${top}" width="${PLOT}" height="${DOPE}" fill="${i % 2 ? '#f6f7fb' : '#fff'}"/>${grid(top, DOPE)}${bars}${text(12, top + 21, esc(name), 16)}`
  })

  const height = dopeTop + names.length * DOPE + 50
  const axis = ticks.map((t) => text(x(t), 60, `${t}`, 15, 'text-anchor="middle"') + text(x(t), height - 20, `${t}`, 15, 'text-anchor="middle"')).join('')
  const head = text(12, 32, `${esc(a.id)}(${esc(a.character)})曲線圖 ${from}–${to}ms|實線=值 虛線=速度 菱形=關鍵影格 淡底=延遲`, 20)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LEFT + PLOT + 40}" height="${height}" viewBox="0 0 ${LEFT + PLOT + 40} ${height}"><rect width="100%" height="100%" fill="#eef1f5"/>${head}${axis}${rows.join('')}${text(12, dopeTop - 6, '攝影表', 18, 'font-weight="bold"')}${dope.join('')}</svg>`
}
