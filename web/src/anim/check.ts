// 自動檢查:AI 改完場景先跑這個,再看影格。
import { BUILTIN } from './characters.ts'
import { CURVE_EASES, curvesFromKeys, PROPS, splitChannel, stiffHint, validEase, type CurvesAction } from './curves.ts'
import { actionEnd, MIN_STEP_MS, reachSolve, actorState, placeAt, steps, strideOf, walkDistance } from './motion.ts'
import { contract, keyToPart, metrics } from './rig.ts'
import { layerMat, MIN_DEPTH } from './depth.ts'
import { SETS } from './sets.ts'
import { expandScene, setDef } from './expand.ts'
import { mergeScenery, sceneryErrors, sceneryHints } from './scenery.ts'
import { camOf, characterOf, groundOf, moodsOf, setOf, solveActor } from './render.ts'
import { H, W, type Character, type Scene, type SceneActor } from './types.ts'

export interface Issue {
  level: 'error' | 'warn' | 'hint'
  actor?: string
  at?: number
  message: string
}

const STEP = 50
const KINDS = ['walk', 'jump', 'wave', 'talk', 'reach', 'keys', 'curves', 'surprise', 'angry', 'sad', 'shrug']

/** curves 動作的格式錯誤 */
function curveErrors(c: Character, q: CurvesAction): string[] {
  const out: string[] = []
  const channels = Object.entries(q.channels ?? {})
  if (!channels.length) return ['channels 是空的']
  for (const [name, ch] of channels) {
    const { part, prop } = splitChannel(name)
    const bad = (m: string) => out.push(`通道「${name}」${m}`)
    const found = c.parts.find((x) => x.id === keyToPart(c, part))
    if (!name.includes('.') || !PROPS.includes(prop)) bad(`要寫成「部件.屬性」,屬性:${PROPS.join('、')}`)
    else if (part === 'root') {
      if (prop !== 'x' && prop !== 'y') bad('root 只有 x、y')
    } else if (!found) bad(`沒有部件「${part}」`)
    if (ch.delay !== undefined && !(ch.delay >= 0)) bad('delay 要是 0 以上的毫秒數')
    if (ch.add && prop === 'variant') bad('variant 不能用 add')
    if (!ch.keys?.length) bad('keys 是空的')
    for (const k of ch.keys ?? []) {
      if (!(k.t >= 0)) bad('t 要是 0 以上的毫秒數')
      if (prop === 'variant') {
        if (typeof k.v !== 'string' || (found && !found.variants?.[k.v])) bad(`沒有替換件「${k.v}」(有:${Object.keys(found?.variants ?? {}).join('、') || '無'})`)
      } else if (!Number.isFinite(k.v)) bad('v 要是數字')
      if (!validEase(k.ease)) bad(`ease「${String(k.ease)}」不認得(有:${CURVE_EASES.join('、')},或 [x1,y1,x2,y2],x 在 0–1)`)
    }
  }
  return out
}

function validate(scene: Scene): Issue[] {
  const out: Issue[] = []
  const err = (message: string, actor?: string) => out.push({ level: 'error', actor, message })
  if (!(scene.duration > 0)) err('duration 要是大於 0 的毫秒數')
  if (!Array.isArray(scene.actors) || (!scene.actors.length && !scene.set && !scene.scatter)) return [...out, { level: 'error', message: 'actors 至少要一個角色(只有場景時可給空陣列,但要有 set)' }]
  if (typeof scene.set === 'string' && !setDef(scene)) err(`找不到場景組「${scene.set}」(有:${Object.keys({ ...SETS, ...scene.sets }).join('、')})`)
  else if (scene.mood && !moodsOf(scene)[scene.mood]) err(`沒有色調「${scene.mood}」(有:${Object.keys(moodsOf(scene)).join('、')})`)
  for (const k of scene.camera ?? []) if (k.follow && !scene.actors?.some((a) => a.id === k.follow)) err(`camera follow:沒有角色「${k.follow}」`)
  for (const m of sceneryErrors(mergeScenery(setDef(scene), scene))) err(m)
  const ids = new Set<string>()
  for (const a of scene.actors) {
    if (ids.has(a.id)) err(`角色 id「${a.id}」重複`, a.id)
    ids.add(a.id)
    const c = scene.characters?.[a.character] ?? BUILTIN[a.character]
    if (!c) {
      err(`找不到角色「${a.character}」`, a.id)
      continue
    }
    const rig = contract(c)
    for (const m of rig.errors) err(`角色「${a.character}」${m}`, a.id)
    if (rig.errors.length) continue
    if (!Number.isFinite(a.x)) err('x 要是數字', a.id)
    if ((a.depth ?? 0) < MIN_DEPTH) err(`depth 最小 ${MIN_DEPTH}`, a.id)
    for (const [i, q] of (a.actions ?? []).entries()) {
      const where = `actions[${i}]`
      if (!KINDS.includes(q.do)) {
        err(`${where}:不認得的動作「${q.do}」(有:${KINDS.join('、')})`, a.id)
        continue
      }
      if (!Number.isFinite(q.at)) err(`${where}:at 要是數字`, a.id)
      if (q.do === 'curves') {
        for (const m of curveErrors(c, q)) err(`${where}:${m}`, a.id)
      } else if (q.do === 'keys') {
        for (const k of q.keys ?? []) {
          for (const [part, p] of Object.entries(k.pose)) {
            const found = c.parts.find((x) => x.id === keyToPart(c, part))
            if (!found) err(`${where}:沒有部件「${part}」`, a.id)
            else if (p.variant && !found.variants?.[p.variant]) err(`${where}:部件「${part}」沒有替換件「${p.variant}」(有:${Object.keys(found.variants ?? {}).join('、') || '無'})`, a.id)
          }
        }
        if (!q.keys?.length) err(`${where}:keys 是空的`, a.id)
      } else if (q.do === 'walk' && q.toX === undefined && q.toDepth === undefined) err(`${where}:walk 要給 toX、toDepth 或 to`, a.id)
      else if (q.do === 'walk' && (q.toDepth ?? 0) < MIN_DEPTH) err(`${where}:toDepth 最小 ${MIN_DEPTH}`, a.id)
      else if (!(q.dur > 0)) err(`${where}:dur 要大於 0`, a.id)
    }
  }
  return out
}

const overlap = (p: SceneActor['actions'], kinds: string[]) => {
  const list = (p ?? []).filter((q) => kinds.includes(q.do)).sort((a, b) => a.at - b.at)
  return list.filter((q, i) => i > 0 && q.at < actionEnd(list[i - 1]))
}

export function checkScene(raw: Scene): Issue[] {
  const { scene, errors } = expandScene(raw)
  if (errors.length) return errors.map((message) => ({ level: 'error', message }))
  const out = validate(scene)
  if (out.some((i) => i.level === 'error')) return out
  const ground = groundOf(scene)
  const warn = (message: string, actor?: string, at?: number) => out.push({ level: 'warn', actor, at, message })
  for (const a of scene.actors) {
    const c = characterOf(scene, a)
    const area = setOf(scene)?.walkable
    if (area)
      for (const q of a.actions ?? []) {
        if (q.do !== 'walk') continue
        const end = placeAt(a, actionEnd(q))
        if (end.x < area.x[0] || end.x > area.x[1] || end.depth < area.depth[0] || end.depth > area.depth[1]) warn(`walk 走出可走範圍 (x ${Math.round(end.x)}, depth ${Math.round(end.depth)})`, a.id, q.at)
      }
    for (const q of a.actions ?? []) {
      if (q.do === 'curves' || q.do === 'keys') {
        const hint = stiffHint(q.do === 'keys' ? curvesFromKeys(c, q) : q)
        if (hint) out.push({ level: 'hint', actor: a.id, at: q.at, message: hint })
      }
      if (actionEnd(q) > scene.duration) warn(`${q.do} 在場景結束後才做完(${actionEnd(q)} > ${scene.duration})`, a.id, q.at)
      if (q.do === 'walk') {
        const { n } = steps(walkDistance(a, q), a.scale ?? 1, strideOf(c))
        if (q.dur / n < MIN_STEP_MS) warn(`走太快:${n} 步只有 ${q.dur}ms,dur 至少 ${n * MIN_STEP_MS}`, a.id, q.at)
        if (q.dur / n > 900) warn(`走太慢,像慢動作:${n} 步花 ${q.dur}ms`, a.id, q.at)
      }
      if (q.do === 'reach') {
        const s = actorState(c, a, ground, q.at + q.dur / 2)
        const target: [number, number] = [((q.target[0] - s.x) * s.dir) / s.scale, (q.target[1] - ground) / s.scale]
        if (!reachSolve(c, s.pose, q.hand ?? 'front', target).reached) warn(`reach 的目標 (${q.target.join(', ')}) 手搆不到,先走近一點`, a.id, q.at)
      }
    }
    for (const q of overlap(a.actions, ['walk', 'jump'])) warn('walk / jump 時間重疊', a.id, q.at)
    for (const q of overlap(a.actions, ['wave', 'reach', 'surprise', 'angry', 'sad', 'shrug', 'jump'])) warn('手勢 / 跳躍時間重疊,動作會互相蓋掉', a.id, q.at)

    // 逐格:出框、穿地、瞬間跳動(每種問題每個角色只報第一次)
    const seen = new Set<string>()
    const once = (key: string, message: string, at: number) => {
      if (!seen.has(key)) warn(message, a.id, at)
      seen.add(key)
    }
    let prev: ReturnType<typeof solveActor>['points'] | null = null
    const before = raw.actors.find((q) => q.id === a.id)
    const offstage = (t: number): boolean => {
      let off = !!before?.start?.startsWith('off')
      for (const q of [...(before?.actions ?? [])].filter((x) => x.do === 'walk').sort((x, y) => x.at - y.at)) {
        if (t < q.at || q.do !== 'walk') break
        const toOff = !!q.to?.startsWith('off')
        if (t < actionEnd(q)) return off || toOff
        off = toOff
      }
      return off
    }
    for (let t = 0; t <= scene.duration; t += STEP) {
      const { points, floor, size } = solveActor(scene, a, t)
      for (const [i, q] of points.entries()) {
        const [x, y] = q.p
        if ((x < 0 || x > W || y < 0 || y > H) && !offstage(t)) once('frame', `${q.part} 出框 (${Math.round(x)}, ${Math.round(y)})`, t)
        if (y > floor + 6 * size) once('ground', `${q.part} 穿到地面下 ${Math.round(y - floor)}px`, t)
        const d = prev ? Math.hypot(x - prev[i].p[0], y - prev[i].p[1]) : 0
        if (d > 170 * size * Math.max(1, metrics(c).u)) once('jump', `${q.part} 在 ${STEP}ms 內跳了 ${Math.round(d)}px,動作不連續`, t)
      }
      prev = points
    }
  }
  for (const message of sceneryHints(mergeScenery(setOf(scene), scene))) out.push({ level: 'hint', message })
  // 鏡頭移動時背景層會不會露邊
  for (const l of (setOf(scene)?.layers ?? []).filter((x) => !x.repeat)) {
    for (let t = 0; t <= scene.duration; t += 250) {
      const m = layerMat(camOf(scene, t), l.depth)
      const left = -m[4] / m[0]
      const right = (W - m[4]) / m[0]
      if (left < l.span[0] || right > l.span[1]) {
        warn(`背景層 ${l.id} 會露出邊緣:需要 x ${Math.round(left)}–${Math.round(right)},圖只有 ${l.span.join('–')}`, undefined, t)
        break
      }
    }
  }
  // 角色互相疊住
  const reported = new Set<string>()
  for (let t = 0; t <= scene.duration; t += 250) {
    const xs = scene.actors.map((a) => ({ a, ...placeAt(a, t) }))
    for (let i = 0; i < xs.length; i++)
      for (let j = i + 1; j < xs.length; j++) {
        const key = `${xs[i].a.id}+${xs[j].a.id}`
        if (!reported.has(key) && Math.abs(xs[i].x - xs[j].x) < 80 && Math.abs(xs[i].depth - xs[j].depth) < 100) {
          reported.add(key)
          warn(`${xs[i].a.id} 和 ${xs[j].a.id} 幾乎疊在一起`, undefined, t)
        }
      }
  }
  return out
}

export function formatIssues(list: Issue[]): string {
  if (!list.length) return '檢查通過,沒有問題'
  return list.map((i) => `[${i.level}]${i.actor ? ` ${i.actor}` : ''}${i.at === undefined ? '' : ` @${i.at}ms`} ${i.message}`).join('\n')
}
