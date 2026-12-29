// 給 AI 判斷節奏用:殘影圖(動作弧線)與速度曲線。
import { partId } from './rig.ts'
import { frameBackdrop, frameBody, actorSvg, solveActor } from './render.ts'
import { H, W, type Action, type Character, type Scene, type SceneActor } from './types.ts'

const f = (n: number): string => (Math.round(n * 10) / 10).toString()
const TRACKS = [
  { role: 'head', kind: 'tip', color: '#1d4ed8', name: '頭' },
  { role: 'handNear', kind: 'tip', color: '#dc2626', name: '前手' },
  { role: 'pelvis', kind: 'at', color: '#15803d', name: '臀' },
] as const

export interface SpanOpts {
  actor?: string
  from?: number
  to?: number
  count?: number
}
/** 量動作時拿掉鏡頭,運鏡與切鏡才不會被當成角色在動 */
const still = (s: Scene): Scene => ({ ...s, camera: undefined })

function pick(scene: Scene, o: SpanOpts): { a: SceneActor; from: number; to: number } {
  const a = scene.actors.find((x) => x.id === (o.actor ?? scene.actors[0]!.id))
  if (!a) throw new Error(`沒有角色「${o.actor}」(有:${scene.actors.map((x) => x.id).join('、')})`)
  return { a, from: o.from ?? 0, to: o.to ?? scene.duration }
}
const trace = (scene: Scene, a: SceneActor, from: number, to: number, step: number) => {
  const times = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
  return times.map((t) => {
    const s = solveActor(scene, a, t)
    return { t, size: s.size, p: TRACKS.map((k) => s.points.find((q) => q.part === partId(s.character, k.role) && q.kind === k.kind)?.p ?? [0, 0]) }
  })
}

export function trailSvg(input: Scene, o: SpanOpts = {}): string {
  const scene = still(input)
  const { a, from, to } = pick(scene, o)
  const n = Math.max(2, Math.min(16, o.count ?? 7))
  const ghosts = Array.from({ length: n }, (_, i) => `<g opacity="${f(0.2 + (0.8 * i) / (n - 1))}">${actorSvg(scene, a, from + ((to - from) * i) / (n - 1))}</g>`).join('')
  const pts = trace(scene, a, from, to, 33)
  const paths = TRACKS.map((k, i) => `<path d="M${pts.map((q) => `${f(q.p[i]![0])} ${f(q.p[i]![1])}`).join(' L')}" fill="none" stroke="${k.color}" stroke-width="4" opacity=".85"/>` + pts.filter((_, j) => j % 3 === 0).map((q) => `<circle cx="${f(q.p[i]![0])}" cy="${f(q.p[i]![1])}" r="6" fill="${k.color}"/>`).join('')).join('')
  const legend = TRACKS.map((k, i) => `<text x="${30 + i * 130}" y="50" font-size="32" font-family="sans-serif" fill="${k.color}">● ${k.name}</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${frameBackdrop(scene, from)}${ghosts}${paths}${legend}<text x="${W - 30}" y="50" text-anchor="end" font-size="28" font-family="monospace">${a.id} ${from}–${to}ms,點距 = 100ms</text></svg>`
}

export function speedSvg(input: Scene, o: SpanOpts = {}): string {
  const scene = still(input)
  const { a, from, to } = pick(scene, o)
  const pts = trace(scene, a, from, to, 33)
  const speeds = TRACKS.map((_, i) => pts.slice(1).map((q, j) => Math.hypot(q.p[i]![0] - pts[j]!.p[i]![0], q.p[i]![1] - pts[j]!.p[i]![1]) / 33))
  const max = Math.max(0.5, ...speeds.flat())
  const rows = TRACKS.map((k, i) => {
    const top = 60 + i * 220
    const line = speeds[i]!.map((v, j) => `${f(100 + (j / Math.max(1, speeds[i]!.length - 1)) * 1780)} ${f(top + 180 - (v / max) * 170)}`).join(' L')
    return `<rect x="100" y="${top}" width="1780" height="180" fill="#fff" stroke="#ccd"/><text x="20" y="${top + 100}" font-size="30" font-family="sans-serif" fill="${k.color}">${k.name}</text><path d="M${line}" fill="none" stroke="${k.color}" stroke-width="4"/>`
  }).join('')
  const acts = (a.actions ?? [])
    .map((q) => {
      const x = 100 + ((q.at - from) / (to - from)) * 1780
      return x < 100 || x > 1880 ? '' : `<path d="M${f(x)} 60V680" stroke="#888" stroke-dasharray="6 6"/><text x="${f(x + 4)}" y="50" font-size="24" font-family="monospace">${q.do}</text>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="760" viewBox="0 0 1920 760"><rect width="1920" height="760" fill="#eef1f5"/>${rows}${acts}<text x="100" y="720" font-size="26" font-family="monospace">${from}ms</text><text x="1880" y="720" text-anchor="end" font-size="26" font-family="monospace">${to}ms,最高 ${f(max)} px/ms</text></svg>`
}

const MOMENTS: { name: string; at: number; action?: Action }[] = [
  { name: '待機', at: 1000 },
  { name: '走路', at: 700, action: { do: 'walk', at: 0, dur: 2000, toX: 1360 } },
  { name: '走路2', at: 900, action: { do: 'walk', at: 0, dur: 2000, toX: 1360 } },
  { name: '揮手', at: 800, action: { do: 'wave', at: 0, dur: 1600 } },
  { name: '說話', at: 780, action: { do: 'talk', at: 0, dur: 1600 } },
  { name: '蓄力', at: 210, action: { do: 'jump', at: 0, dur: 1000 } },
  { name: '跳最高', at: 500, action: { do: 'jump', at: 0, dur: 1000 } },
  { name: '驚訝', at: 800, action: { do: 'surprise', at: 0, dur: 1600 } },
  { name: '生氣', at: 800, action: { do: 'angry', at: 0, dur: 1600 } },
  { name: '難過', at: 800, action: { do: 'sad', at: 0, dur: 1600 } },
  { name: '聳肩', at: 800, action: { do: 'shrug', at: 0, dur: 1600 } },
  { name: '伸手', at: 800, action: { do: 'reach', at: 0, dur: 1600, target: [1100, 560] } },
]

/** 相容性總表:每個角色(列)× 每個動作(欄),一眼看出哪個組合壞掉 */
export function matrixSvg(characters: Record<string, Character>): string {
  const names = Object.keys(characters)
  const view = [700, 40, 520, 890]
  const cw = 240
  const ch = Math.round((cw * view[3]!) / view[2]!)
  const cells = names.flatMap((name, row) =>
    MOMENTS.map((m, col) => {
      // 走路格把起點往回推,讓量測時刻的角色落在框中央
      const walking = m.action?.do === 'walk'
      const x = walking ? 960 - 400 * (m.at / 2000) : 960
      const action = walking ? { ...m.action, toX: x + 400 } : m.action
      const scene: Scene = { duration: 2000, characters, actors: [{ id: 'm', character: name, x, actions: action ? [action as Action] : [] }] }
      const [px, py] = [col * cw, 40 + row * ch]
      return `<svg x="${px}" y="${py}" width="${cw}" height="${ch}" viewBox="${view.join(' ')}" overflow="hidden">${frameBody(scene, m.at)}</svg><rect x="${px}" y="${py}" width="${cw}" height="${ch}" fill="none" stroke="#333" stroke-width="2"/><text x="${px + 8}" y="${py + 24}" font-size="20" font-family="sans-serif">${name}</text>`
    }),
  )
  const heads = MOMENTS.map((m, i) => `<text x="${i * cw + cw / 2}" y="28" text-anchor="middle" font-size="22" font-family="sans-serif">${m.name}</text>`).join('')
  const [w, h] = [MOMENTS.length * cw, 40 + names.length * ch]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#eef1f5"/>${heads}${cells.join('')}</svg>`
}
