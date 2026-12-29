import { describe, expect, it } from 'vitest'
import demo from '../../art/anim/demo.json'
import parkDemo from '../../art/anim/park.json'
import strollDemo from '../../art/anim/stroll.json'
import livelyDemo from '../../art/anim/lively.json'
import curvesDemo from '../../art/anim/curves.json'
import sceneryDemo from '../../art/anim/scenery.json'
import { actorState } from './motion.ts'
import { livelyWeight } from './lively.ts'
import { BUILTIN, cameraAt, checkScene, contract, expandScene, metrics, frameSvg, placeScenery, project, sfxEvents, solveActor, channelValue, curvesFromKeys, easeAt, editAction, graphSvg, stagger, type CurvesAction, type Scene, type SceneActor } from './index.ts'

const walker: SceneActor = { id: 'a', character: 'dot', x: 300, actions: [{ do: 'walk', at: 0, dur: 2400, toX: 840 }] }
const scene = (a: SceneActor, duration = 3000): Scene => ({ duration, actors: [a] })
const point = (s: Scene, a: SceneActor, ms: number, part: string, kind: 'at' | 'tip' = 'at') => solveActor(s, a, ms).points.find((p) => p.part === part && p.kind === kind)!.p

describe('anim', () => {
  it('示範場景通過檢查,同一時間畫出同一張圖', () => {
    expect(checkScene(demo as unknown as Scene)).toEqual([])
    expect(frameSvg(demo as unknown as Scene, 1234)).toBe(frameSvg(demo as unknown as Scene, 1234))
  })
  it('走路:著地的腳不滑', () => {
    // 6 步、每步 400ms;混合結束後,前腳在 800–1200ms 著地
    const s = scene(walker)
    const x = [850, 950, 1050, 1150].map((t) => point(s, walker, t, 'foot_front')[0])
    for (const v of x) expect(v).toBeCloseTo(x[0]!, 0)
  })
  it('reach:手伸到指定位置', () => {
    const a: SceneActor = { id: 'a', character: 'dot', x: 500, actions: [{ do: 'reach', at: 0, dur: 2000, target: [600, 640] }] }
    const wrist = point(scene(a), a, 1000, 'hand_front')
    expect(wrist[0]).toBeCloseTo(600, 0)
    expect(wrist[1]).toBeCloseTo(640, 0)
  })
  it('檢查:錯的部件名是 error;出框、搆不到、走太快是 warn', () => {
    expect(checkScene(scene({ id: 'a', character: 'dot', x: 500, actions: [{ do: 'keys', at: 0, keys: [{ t: 100, pose: { tail: { rot: 1 } } }] }] }))[0]).toMatchObject({ level: 'error' })
    const bad = checkScene(scene({ id: 'a', character: 'dot', x: 500, actions: [{ do: 'walk', at: 0, dur: 300, toX: 2100 }, { do: 'reach', at: 1000, dur: 1000, target: [100, 100] }] }))
    const text = bad.map((i) => i.message).join('\n')
    expect(text).toContain('走太快')
    expect(text).toContain('出框')
    expect(text).toContain('搆不到')
  })
})

describe('anim 遠近', () => {
  it('比例:表演面不變,遠的小、腳底高、鏡頭移動時位移少', () => {
    const still = [1, 0, 0, 1, 0, 0]
    project(cameraAt(undefined, 0), 0).forEach((v, i) => expect(v).toBeCloseTo(still[i]!, 6))
    const far = project({ x: 960, y: 540, zoom: 1 }, 1000)
    expect(far[0]).toBeCloseTo(0.5)
    expect(far[3] * 900 + far[5]).toBeCloseTo(730)
    const moved = project({ x: 1160, y: 540, zoom: 1 }, 1000)
    expect(far[4] - moved[4]).toBeCloseTo(100)
  })
  it('鏡頭:關鍵影格之間補間', () => {
    const keys = [{ at: 0, x: 960 }, { at: 1000, x: 1160, ease: 'linear' as const }]
    expect(cameraAt(keys, 500).x).toBeCloseTo(1060)
    expect(cameraAt(keys, 5000)).toEqual({ x: 1160, y: 540, zoom: 1 })
  })
  it('公園示範通過檢查;鏡頭拉太遠會提醒背景露邊', () => {
    expect(checkScene(parkDemo as unknown as Scene)).toEqual([])
    const wide = checkScene({ duration: 1000, set: 'park', camera: [{ at: 0, x: 6000 }], actors: [{ id: 'a', character: 'dot', x: 6000 }] })
    expect(wide.map((i) => i.message).join()).toContain('露出邊緣')
  })
})

describe('anim 動畫感', () => {
  const s = livelyDemo as unknown as Scene
  const a = s.actors[0]!
  it('示範通過檢查;跳躍離地、蓄力時壓扁', () => {
    expect(checkScene(s)).toEqual([])
    const top = (ms: number) => point(s, a, ms, 'head', 'tip')[1]
    expect(top(2650)).toBeGreaterThan(top(2300))
    expect(top(3000)).toBeLessThan(top(2300) - 100)
  })
  it('lively:false 沒有預備反向與漫畫效果', () => {
    expect(livelyWeight(20, 2000, 300)).toBeLessThan(0)
    expect(livelyWeight(330, 2000, 300)).toBeGreaterThan(1)
    expect(frameSvg(s, 3600)).not.toEqual(frameSvg({ ...s, lively: false }, 3600))
  })
  it('音效事件跟著動作', () => {
    const kinds = sfxEvents(s).map((e) => e.kind)
    for (const k of ['step', 'whoosh', 'thud', 'pop', 'low', 'blip']) expect(kinds).toContain(k)
  })
})

describe('anim 通用化', () => {
  const tall: SceneActor = { id: 'a', character: 'gan', x: 300, actions: [{ do: 'walk', at: 0, dur: 2400, toX: 900 }] }
  it('內建角色都符合骨架合約;腿長不同,換算比例不同', () => {
    for (const c of Object.values(BUILTIN)) expect(contract(c)).toEqual({ errors: [], warns: [] })
    expect(metrics(BUILTIN.dot!).u).toBe(1)
    expect(metrics(BUILTIN.gan!).u).toBeGreaterThan(1.3)
  })
  it('第二個角色走路也不滑步', () => {
    const s = scene(tall)
    // 4 步、每步 600ms,前腳在 1200–1800ms 著地
    const x = [1300, 1400, 1500, 1600].map((t) => point(s, tall, t, 'shoeR')[0])
    for (const v of x) expect(v).toBeCloseTo(x[0]!, 0)
  })
  it('每個角色做每個動作都通過檢查', () => {
    for (const name of Object.keys(BUILTIN)) {
      const acts = ['wave', 'talk', 'jump', 'surprise', 'angry', 'sad', 'shrug'].map((d, i) => ({ do: d, at: i * 2000, dur: 1500 }))
      const issues = checkScene({ duration: 14000, actors: [{ id: 'm', character: name, x: 960, actions: acts as SceneActor['actions'] }] })
      expect(issues, name).toEqual([])
    }
  })
  it('缺身體位置會報錯', () => {
    const issues = checkScene({ duration: 1000, characters: { bad: { parts: [{ id: 'hips', at: [0, 0], z: 0 }] } }, actors: [{ id: 'a', character: 'bad', x: 500 }] })
    expect(issues[0]).toMatchObject({ level: 'error' })
  })
})

describe('anim 素材與位置', () => {
  it('具名位置展開成座標;打錯名稱是 error', () => {
    const s: Scene = { duration: 3000, set: 'classroom', actors: [{ id: 'a', character: 'dot', x: 0, start: 'board', offset: -100, actions: [{ do: 'walk', at: 0, dur: 2000, to: 'desk' }] }] }
    const a = expandScene(s).scene.actors[0]!
    expect(a).toMatchObject({ x: 860, depth: 420 })
    expect(a.actions![0]).toMatchObject({ toX: 1400, toDepth: 80 })
    expect(checkScene({ ...s, actors: [{ id: 'a', character: 'dot', x: 0, start: 'moon' }] })[0]).toMatchObject({ level: 'error' })
  })
  it('色調改變畫面;鏡頭跟著角色走', () => {
    const s = strollDemo as unknown as Scene
    expect(checkScene(s)).toEqual([])
    expect(frameSvg({ ...s, mood: 'night' }, 4000)).toContain('mood-50-58-82')
    const hips = (ms: number) => point(s, s.actors[0]!, ms, 'hips')[0]
    expect(Math.abs(hips(6000) - hips(3000))).toBeLessThan(20)
  })
})

describe('anim 各部位曲線', () => {
  const dot = BUILTIN.dot!
  const ch = (delay: number, ...keys: [number, number][]) => ({ delay, keys: keys.map(([t, v]) => ({ t, v })) })
  const withCurves = (channels: CurvesAction['channels'], extra: SceneActor['actions'] = []): Scene => ({ duration: 3000, actors: [{ id: 'a', character: 'dot', x: 500, actions: [...extra!, { do: 'curves', at: 0, channels }] }] })
  const pose = (s: Scene, ms: number) => actorState(dot, s.actors[0]!, 900, ms, s.lively !== false)

  it('delay 前不影響姿勢,之後緩動到值並停住', () => {
    const c = ch(200, [400, 90])
    expect(channelValue(c, 199, 10)).toBeUndefined()
    expect(channelValue(c, 200, 10)).toBe(10)
    expect(channelValue(c, 400, 10)).toBeCloseTo(50)
    expect(channelValue(c, 5000, 10)).toBe(90)
  })
  it('緩動:anticipate 先反向、overshoot 衝過頭、bezier 可超出,端點都是 0 和 1', () => {
    for (const e of ['anticipate', 'overshoot', 'anticipateOvershoot', [0.3, 1.5, 0.6, 1]] as const) {
      expect(easeAt(e as never, 0)).toBeCloseTo(0)
      expect(easeAt(e as never, 1)).toBeCloseTo(1)
    }
    expect(easeAt('anticipate', 0.2)).toBeLessThan(0)
    expect(easeAt('overshoot', 0.7)).toBeGreaterThan(1)
    expect(easeAt([0.3, 1.5, 0.6, 1], 0.6)).toBeGreaterThan(1)
    expect(easeAt([0.25, 0.25, 0.75, 0.75], 0.4)).toBeCloseTo(0.4, 4)
  })
  it('通道互相獨立;add 疊加在其他動作上;root 移動整個角色', () => {
    const s = withCurves({ 'armNear.rot': ch(0, [200, -90]), 'forearmNear.rot': ch(500, [200, -40]), 'root.x': ch(0, [200, 100]), 'root.y': ch(0, [200, -30]) })
    expect(pose(s, 300).pose.arm_front!.rot).toBe(-90)
    expect(pose(s, 300).pose.forearm_front!.rot).toBe(-6)
    expect(pose(s, 900).pose.forearm_front!.rot).toBe(-40)
    expect(pose(s, 300)).toMatchObject({ x: 600, lift: 30 })
    const wave = withCurves({}, [{ do: 'wave', at: 0, dur: 2000 }])
    const added = withCurves({ 'head.rot': { add: true, keys: [{ t: 0, v: 15 }] } }, [{ do: 'wave', at: 0, dur: 2000 }])
    expect(pose(added, 900).pose.head!.rot! - pose(wave, 900).pose.head!.rot!).toBeCloseTo(15)
  })
  it('keys 轉成 curves,畫面完全一樣', () => {
    const keys: SceneActor['actions'] = [{ do: 'keys', at: 100, keys: [
      { t: 300, pose: { armNear: { rot: -90 }, mouth: { variant: 'wide' } } },
      { t: 700, ease: 'elastic', pose: { head: { y: 5 } } },
      { t: 1100, ease: 'back', pose: { armNear: { rot: -20, x: 4 }, mouth: { variant: 'closed' } } },
    ] }]
    const before: Scene = { duration: 2000, actors: [{ id: 'a', character: 'dot', x: 500, actions: keys }] }
    const after: Scene = { duration: 2000, actors: [{ id: 'a', character: 'dot', x: 500, actions: [curvesFromKeys(dot, keys![0] as never)] }] }
    for (let t = 0; t <= 2000; t += 23) expect(frameSvg(after, t), `${t}ms`).toBe(frameSvg(before, t))
  })
  it('stagger:沿鏈條依序延遲,重跑結果相同,沒有通道的部位略過', () => {
    const a: CurvesAction = { do: 'curves', at: 0, channels: { 'arm_front.rot': ch(0, [200, -90]), 'forearm_front.rot': ch(0, [200, -40]), 'tuft.rot': ch(0, [200, 10]), 'arm_front.variant': { keys: [{ t: 0, v: 'open' }] } } }
    const r = stagger(dot, a, ['armNear', 'forearmNear', 'handNear', 'tuft'], 80)
    expect(Object.values(r.action.channels).map((c) => c.delay)).toEqual([0, 80, 240, undefined])
    expect(r.skipped).toEqual(['handNear'])
    expect(stagger(dot, r.action, ['armNear', 'forearmNear', 'handNear', 'tuft'], 80).action).toEqual(r.action)
    expect(() => stagger(dot, a, ['footNear'], 80)).toThrow('沒有')
  })
  it('editAction:改一格、刪通道;keys 要先 convert', () => {
    const a: CurvesAction = { do: 'curves', at: 0, channels: { 'arm_front.rot': ch(0, [200, -90]) } }
    expect(editAction(dot, a, { op: 'key', channel: 'armNear.rot', t: 100, v: 20 }).action.channels['arm_front.rot']!.keys.map((k) => k.v)).toEqual([20, -90])
    expect(editAction(dot, a, { op: 'delete', channel: 'arm_front.rot' }).action.channels).toEqual({})
    expect(() => editAction(dot, { do: 'keys', at: 0, keys: [] }, { op: 'delay', channel: 'head.rot', ms: 1 })).toThrow('convert')
  })
  it('檢查:格式錯誤是 error', () => {
    const issues = checkScene(withCurves({ 'tail.rot': ch(0, [1, 1]), 'head.spin': ch(0, [1, 1]), 'head.rot': { keys: [{ t: 1, v: 1, ease: 'wobble' as never }] } }))
    expect(issues.filter((i) => i.level === 'error')).toHaveLength(3)
  })
  it('示範:僵硬那個有提示,錯開那個沒有;曲線圖每個通道一列', () => {
    const s = curvesDemo as unknown as Scene
    const issues = checkScene(s)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ level: 'hint', actor: 'stiff' })
    const svg = graphSvg(s, { actor: 'staggered' })
    for (const name of Object.keys((s.actors[1]!.actions![0] as CurvesAction).channels)) expect(svg).toContain(name)
    expect(graphSvg(s, { actor: 'stiff', channels: ['root.y'], from: 0, to: 1000 })).toContain('root.y')
  })
})

describe('anim 佈景物件', () => {
  const s = sceneryDemo as unknown as Scene
  const cam = { x: 960, y: 540, zoom: 1 }
  const box = '<circle r="5"/>'
  const ids = (list: { svg: string }[]) => list.map((p) => p.svg.match(/data-scenery="([^"]+)"/)![1]!)

  it('示範通過檢查;跳著看和連著看畫出同一張圖', () => {
    expect(checkScene(s)).toEqual([])
    const direct = frameSvg(s, 7300)
    for (let t = 0; t <= 9000; t += 500) frameSvg(s, t)
    expect(frameSvg(s, 7300)).toBe(direct)
    expect(direct).toContain('data-scenery="leaf#')
    expect(frameSvg({ ...s, scatter: s.scatter!.map((r) => ({ ...r, seed: r.seed! + 1 })) }, 7300)).not.toBe(direct)
  })
  it('飄移:繞一圈接得起來,邊界不會憑空跳出', () => {
    const scenery = { objects: { c: { svg: box, width: 50, motion: [{ do: 'drift' as const, speed: [100, 100] as [number, number] }] } }, scatter: [{ object: 'c', count: 4, x: [0, 2400] as [number, number], y: [100, 100] as [number, number] }] }
    expect(placeScenery(scenery, cam, 24000)).toEqual(placeScenery(scenery, cam, 0))
    const xs = (ms: number) => placeScenery(scenery, cam, ms).map((p) => Number(p.svg.match(/translate\(([-\d.]+)/)![1]))
    for (let ms = 0; ms < 24000; ms += 100) {
      // 每一步新出現的都在畫面外緣之外
      const before = xs(ms)
      for (const x of xs(ms + 100)) if (!before.some((b) => Math.abs(x - b - 10) < 0.01)) expect(x < 0 || x > 1920).toBe(true)
    }
  })
  it('落下:循環接合處看不見,落點是該深度的地面', () => {
    const scenery = { objects: { l: { svg: box, motion: [{ do: 'fall' as const, speed: 100 }] } }, scatter: [{ object: 'l', count: 1, x: [900, 1000] as [number, number], y: [300, 'ground'] as [number, 'ground'] }] }
    let prev = 0
    let ground = 0
    for (let ms = 0; ms < 20000; ms += 20) {
      const svg = placeScenery(scenery, cam, ms)[0]!.svg
      const y = Number(svg.match(/translate\([-\d.]+ ([-\d.]+)/)![1])
      if (y < prev - 100) expect(Number(svg.match(/opacity="([\d.]+)"/)![1])).toBeLessThan(0.1)
      ground = Math.max(ground, y)
      prev = y
    }
    expect(ground).toBeCloseTo(900, 0)
  })
  it('無限鋪:鏡頭走多遠都有,同一份位置不變', () => {
    const scenery = { objects: { t: { svg: box, width: 100 } }, scatter: [{ object: 't', every: 400 }] }
    const near = ids(placeScenery(scenery, cam, 0))
    const far = placeScenery(scenery, { ...cam, x: 100000 }, 0)
    expect(far.length).toBeGreaterThanOrEqual(4)
    const moved = placeScenery(scenery, { ...cam, x: 1160 }, 0)
    const at = (list: { svg: string }[], id: string) => list.find((p) => p.svg.includes(`"${id}"`))!.svg.match(/translate\([^)]*\)/)![0]
    for (const id of ids(moved).filter((i) => near.includes(i))) expect(at(moved, id)).toBe(at(placeScenery(scenery, cam, 0), id))
  })
  it('沒有佈景的場景不受影響', () => {
    const plain = parkDemo as unknown as Scene
    expect(frameSvg({ ...plain, objects: {}, scatter: [] }, 3000)).toBe(frameSvg(plain, 3000))
    expect(frameSvg(plain, 3000)).not.toContain('data-scenery')
  })
  it('寫錯的物件名、參數有清楚的訊息', () => {
    const text = checkScene({ duration: 1000, set: 'park', actors: [], objects: { t: { svg: box, motion: [{ do: 'spin' } as never, { do: 'sway', angel: 2 } as never] } }, scatter: [{ object: 'tree', cout: 3 } as never] }).map((i) => i.message).join('\n')
    for (const part of ['不認得的動法「spin」', '不認得的參數「angel」', '找不到物件「tree」', '不認得的參數「cout」', 'count 和 every']) expect(text).toContain(part)
  })
})
