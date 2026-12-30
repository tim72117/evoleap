import { BUILTIN } from './characters.ts'
import { actorState, placeAt, rootMat } from './motion.ts'
import { followX, repeatOffsets } from '../parallax/parallax.ts'
import { effectsSvg, sfxEvents } from './effects.ts'
import { cameraAt, shakeAt, hazeOf, HORIZON, layerMat, project } from './depth.ts'
import { setDef } from './expand.ts'
import { mergeScenery, placeScenery, type Placed } from './scenery.ts'
import { forAspect, forMood, MOODS, SETS, swayOf } from './sets.ts'
import { apply, mul, solveWorld } from './skeleton.ts'
import { H, W, type Character, type Prop, type Scene, type SceneActor, type SetDef, type Vec } from './types.ts'

/** 這一刻的鏡頭。跟隨時取最近 0.6 秒位置的平均,鏡頭會稍微慢半拍、不會頓 */
export function camOf(scene: Scene, ms: number) {
  return cameraAt(scene.camera, ms, (id) => {
    const a = scene.actors.find((x) => x.id === id)
    return a ? followX((t) => placeAt(a, t).x, ms) : W / 2
  })
}
/** 有 repeat 的圖鋪滿看得到的範圍 */
const tiled = (m: number[], period: number | undefined, svg: string): string =>
  period ? repeatOffsets(m as Parameters<typeof repeatOffsets>[0], period, 600).map((dx) => `<g transform="translate(${f(dx)} 0)">${svg}</g>`).join('') : svg
export const groundOf = (s: Scene): number => s.ground ?? 900

export function characterOf(scene: Scene, a: SceneActor): Character {
  const c = scene.characters?.[a.character] ?? BUILTIN[a.character]
  if (!c) throw new Error(`找不到角色「${a.character}」(有:${Object.keys({ ...BUILTIN, ...scene.characters }).join('、')})`)
  return c
}

/** 角色在 ms 的矩陣與各部件的支點、末端(舞台座標) */
export function solveActor(scene: Scene, a: SceneActor, ms: number) {
  const c = characterOf(scene, a)
  const state = actorState(c, a, groundOf(scene), ms, scene.lively !== false)
  const view = project(camOf(scene, ms), state.depth)
  const world = solveWorld(c, state.pose, mul(view, rootMat(state, groundOf(scene))))
  const floor = apply(view, [state.x, groundOf(scene)])[1]
  const points: { part: string; kind: 'at' | 'tip'; p: Vec }[] = []
  for (const part of c.parts) {
    const m = world.get(part.id)!
    points.push({ part: part.id, kind: 'at', p: apply(m, [0, 0]) })
    if (part.tip) points.push({ part: part.id, kind: 'tip', p: apply(m, part.tip) })
  }
  return { character: c, state, world, points, floor, size: state.scale * view[0] }
}

const f = (n: number): string => (Math.round(n * 1000) / 1000).toString()

export function actorSvg(scene: Scene, a: SceneActor, ms: number): string {
  const { character, state, world } = solveActor(scene, a, ms)
  return [...character.parts]
    .sort((p, q) => p.z - q.z)
    .map((p) => {
      const want = state.pose[p.id]?.variant
      const shape = p.variants ? ((want && p.variants[want]) || Object.values(p.variants)[0]) : (p.svg ?? '')
      return `<g transform="matrix(${world.get(p.id)!.map(f).join(' ')})" data-part="${a.id}.${p.id}">${shape}</g>`
    })
    .join('')
}

export function setOf(scene: Scene): SetDef | undefined {
  const set = setDef(scene)
  if (!set && typeof scene.set === 'string') throw new Error(`找不到場景組「${scene.set}」(有:${Object.keys({ ...SETS, ...scene.sets }).join('、')})`)
  return set
}
export const moodsOf = (scene: Scene) => ({ ...MOODS, ...setDef(scene)?.moods })
const moodOf = (scene: Scene) => moodsOf(scene)[scene.mood ?? 'day'] ?? {}

/** 整個畫面乘上色調(天色已經換過,不再染) */
function tinted(scene: Scene, body: string): string {
  const t = moodOf(scene).tint
  if (!t) return body
  const id = `mood-${t.map((v) => Math.round(v * 100)).join('-')}`
  const channel = (i: number, name: string): string => `<feFunc${name} type="linear" slope="${f(t[i]!)}"/>`
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer>${channel(0, 'R')}${channel(1, 'G')}${channel(2, 'B')}</feComponentTransfer></filter><g filter="url(#${id})">${body}</g>`
}

const matrix = (m: number[]): string => `matrix(${m.map(f).join(' ')})`

/** 遠處的東西往天色靠 */
function hazed(body: string, depth: number, sky: string, defined?: Set<string>): string {
  const h = hazeOf(depth)
  if (!h) return body
  const id = `haze${Math.round(h * 100)}-${sky.slice(1)}`
  // 佈景物件很多,同一個濾鏡只定義一次
  if (defined?.has(id)) return `<g filter="url(#${id})">${body}</g>`
  defined?.add(id)
  const channel = (i: number, name: string): string => `<feFunc${name} type="linear" slope="${f(1 - h)}" intercept="${f((parseInt(sky.slice(1 + i * 2, 3 + i * 2), 16) / 255) * h)}"/>`
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer>${channel(0, 'R')}${channel(1, 'G')}${channel(2, 'B')}</feComponentTransfer></filter><g filter="url(#${id})">${body}</g>`
}

/** 佈景物件分成兩邊:比背景層遠的空中物件夾在背景層之間,其餘和景物、角色一起照深度畫 */
function sceneryOf(scene: Scene, ms: number): { behind: Placed[]; world: Placed[] } {
  const set = setOf(scene)
  const nearest = Math.min(...(set?.layers ?? []).map((l) => l.depth))
  const all = placeScenery(mergeScenery(set, scene), camOf(scene, ms), ms, groundOf(scene))
  return { behind: all.filter((p) => p.air && p.depth > nearest), world: all.filter((p) => !(p.air && p.depth > nearest)) }
}

export function frameBackdrop(scene: Scene, ms: number, placed = sceneryOf(scene, ms)): string {
  const set = setOf(scene)
  const g = groundOf(scene)
  const cam = camOf(scene, ms)
  const deep = !!(set || scene.camera || scene.props || scene.scatter || scene.actors.some((a) => a.depth || a.actions?.some((q) => q.do === 'walk' && q.toDepth !== undefined)))
  const mood = moodOf(scene)
  const sky = mood.sky ?? set?.sky ?? '#dff1fb'
  const top = deep ? HORIZON : g
  return (
    scene.background ??
    `<rect width="${W}" height="${H}" fill="${sky}"/>` +
      tinted(scene, [
        ...forMood(forAspect(set?.layers, 'landscape'), scene.mood ?? 'day').map((l) => {
          const m = layerMat(cam, l.depth)
          return { depth: l.depth, svg: `<g transform="${matrix(m)}${swayOf(l.sway, ms)}" data-layer="${l.id}">${tiled(m, l.repeat, l.svg)}</g>` }
        }),
        ...placed.behind,
      ].sort((a, b) => b.depth - a.depth).map((i) => i.svg).join('') +
      (set?.ground === 'none' ? '' : `<rect y="${top}" width="${W}" height="${H - top}" fill="${mood.ground ?? set?.ground ?? '#b5d99c'}"/>`)) +
      (deep ? '' : `<path d="M0 ${g}H${W}" stroke="#5c8a4a" stroke-width="4"/>`)
  )
}

export function frameBody(scene: Scene, ms: number): string {
  const set = setOf(scene)
  const g = groundOf(scene)
  const cam = camOf(scene, ms)
  const sky = moodOf(scene).sky ?? set?.sky ?? '#dff1fb'
  const placed = sceneryOf(scene, ms)
  const defined = new Set<string>()
  // scene.background 取代整個背景時,遠處的佈景仍要畫在它上面
  let out = frameBackdrop(scene, ms, placed) + (scene.background ? tinted(scene, placed.behind.map((p) => p.svg).join('')) : '')
  let world = ''
  const items: { depth: number; svg: () => string; air?: boolean; scenery?: boolean }[] = [
    ...[...forAspect(set?.props, 'landscape'), ...(scene.props ?? [])].map((p: Prop) => ({
      depth: p.depth,
      svg: () => {
        const m = mul(project(cam, p.depth), [1, 0, 0, 1, p.x, g])
        return `<g transform="${matrix(m)}" data-prop="${p.id}">${tiled(m, p.repeat, p.svg)}</g>`
      },
    })),
    ...placed.world.map((p) => ({ depth: p.depth, air: p.air, scenery: true, svg: () => p.svg })),
    ...scene.actors.map((a) => ({ depth: placeAt(a, ms).depth, svg: () => actorSvg(scene, a, ms) })),
  ]
  // 由遠到近畫;同深度時角色在景物前面
  for (const item of items.sort((a, b) => b.depth - a.depth)) world += item.air ? item.svg() : hazed(item.svg(), item.depth, sky, item.scenery ? defined : undefined)
  out += tinted(scene, world)
  if (scene.lively !== false) out += scene.actors.map((a) => effectsSvg(scene, a, ms)).join('')
  const [dx, dy] = shakeAt(scene.camera, ms)
  // 震動時整個畫面稍微放大,邊緣才不會露白
  return dx || dy ? `<g transform="translate(${f(dx - W * 0.015)} ${f(dy - H * 0.015)}) scale(1.03)">${out}</g>` : out
}
export function frameSvg(scene: Scene, ms: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${frameBody(scene, ms)}</svg>`
}

export interface SheetOpts {
  from?: number
  to?: number
  count?: number
  cols?: number
  /** 只框住這個角色(看動作細節);各格用同一個框 */
  focus?: string
}

export function sheetTimes(scene: Scene, o: SheetOpts = {}): number[] {
  const from = o.from ?? 0
  const to = o.to ?? scene.duration
  const n = Math.max(2, Math.min(48, o.count ?? 12))
  return Array.from({ length: n }, (_, i) => Math.round(from + ((to - from) * i) / (n - 1)))
}

/** 連續影格拼成一張圖,每格標時間 */
export function sheetSvg(scene: Scene, o: SheetOpts = {}): string {
  const times = sheetTimes(scene, o)
  let view = [0, 0, W, H]
  if (o.focus) {
    const a = scene.actors.find((x) => x.id === o.focus)
    if (!a) throw new Error(`沒有角色「${o.focus}」(有:${scene.actors.map((x) => x.id).join('、')})`)
    const pts = times.flatMap((t) => solveActor(scene, a, t).points.map((q) => q.p))
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const pad = 90 * (a.scale ?? 1)
    view = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - Math.min(...ys) + pad * 2]
  }
  const cols = o.cols ?? Math.ceil(Math.sqrt(times.length))
  const cw = 480
  const ch = Math.round(Math.min(cw * 1.4, (cw * view[3]) / view[2]))
  const rows = Math.ceil(times.length / cols)
  const cells = times.map((t, i) => {
    const x = (i % cols) * cw
    const y = Math.floor(i / cols) * ch
    return `<svg x="${x}" y="${y}" width="${cw}" height="${ch}" viewBox="${view.map(f).join(' ')}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${frameBody(scene, t)}</svg><rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="none" stroke="#222" stroke-width="2"/><text x="${x + 10}" y="${y + 28}" font-size="24" font-family="monospace" fill="#111" stroke="#fff" stroke-width="5" paint-order="stroke">${t}ms</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * ch}" viewBox="0 0 ${cols * cw} ${rows * ch}">${cells.join('')}</svg>`
}

/** 給人看的自動播放網頁(單一檔案);compare 給另一版會上下並排。音效用 WebAudio 合成,按「開聲音」後才有 */
export function previewHtml(scene: Scene, o: { fps?: number; compare?: Scene; labels?: [string, string] } = {}): string {
  const fps = o.fps ?? 24
  const n = Math.max(1, Math.round((scene.duration / 1000) * fps))
  const scenes = o.compare ? [o.compare, scene] : [scene]
  const data = scenes.map((s) => Array.from({ length: n + 1 }, (_, i) => frameBody(s, Math.min(s.duration, (i * 1000) / fps))))
  const json = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c')
  const names = o.compare ? (o.labels ?? ['改前', '改後']) : ['']
  const views = names.map((name, i) => `${name ? `<h3>${name}</h3>` : ''}<svg id="v${i}" viewBox="0 0 ${W} ${H}"></svg>`).join('')
  return `<!doctype html><meta charset="utf-8"><title>動畫預覽</title><style>body{margin:0;background:#111;color:#eee;font:14px monospace}h3{margin:6px 8px}svg{display:block;margin:0 auto;aspect-ratio:16/9;width:min(100%,${o.compare ? 72 : 158}vh)}div{display:flex;gap:8px;padding:8px}input{flex:1}</style>${views}<div><button id="b">暫停</button><button id="m">開聲音</button><input id="r" type="range" min="0" max="${n}" value="0"><span id="t"></span></div><script>const F=${json(data)},S=${json(sfxEvents(scene))};let i=0,on=true,ac=null;
function play(k){if(!ac)return;const T={step:[120,.05,'triangle',.25],thud:[70,.18,'sine',.7],whoosh:[300,.22,'sawtooth',.08,900],pop:[520,.12,'square',.12,1100],blip:[330,.06,'square',.05],low:[180,.35,'sawtooth',.1,90]}[k];const o=ac.createOscillator(),g=ac.createGain(),t0=ac.currentTime;o.type=T[2];o.frequency.setValueAtTime(T[0]+(k==='blip'?Math.random()*120:0),t0);if(T[4])o.frequency.exponentialRampToValueAtTime(T[4],t0+T[1]);g.gain.setValueAtTime(T[3],t0);g.gain.exponentialRampToValueAtTime(.001,t0+T[1]);o.connect(g).connect(ac.destination);o.start(t0);o.stop(t0+T[1])}
const show=()=>{F.forEach((v,j)=>document.getElementById('v'+j).innerHTML=v[i]);r.value=i;t.textContent=(i/${fps}).toFixed(2)+'s'};
setInterval(()=>{if(!on)return;const a=i*1000/${fps};i=(i+1)%F[0].length;const c=i*1000/${fps};S.forEach(e=>{if(e.at>a&&e.at<=c)play(e.kind)});show()},${Math.round(1000 / fps)});
r.oninput=()=>{on=false;b.textContent='播放';i=+r.value;show()};b.onclick=()=>{on=!on;b.textContent=on?'暫停':'播放'};m.onclick=()=>{if(ac){ac.close();ac=null;m.textContent='開聲音'}else{ac=new AudioContext();m.textContent='關聲音';i=0;on=true;b.textContent='暫停'}};show()</script>`
}
