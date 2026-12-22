import { writeProps } from '../../live/actors/then-now/fixtures'
import { describe, expect, it } from 'vitest'
import { ACTORS } from '../../live/actors'
import thenNow from '../../live/actors/then-now/actor'
import type { AnyActor, ScriptStep, StageScript } from '../../live/types'
import { actionsOf, checkDemo, LINE_DELAY, locate, planDemo, instantStep, planLines, screenAfter, screenOf, startOf, type DemoItem } from './demoEngine'
import { captionMs, checkDemoActions, demoSpeech, flattenDemos, withDemoTimeline } from './demoTimeline'
import { momentsOf } from './scene'

const demo: DemoItem[] = [
  { id: 'a1', segment: 'then', section: 1, say: '開場', do: { handwrite: true, at: 8300 } },
  { id: 'a2', ms: 500 },
  { id: 'a3', section: 2, ms: 1000, do: { handwrite: true } },
  { id: 'b1', segment: 'frame', reset: false, ms: 1350, do: [{ turn: 'frame', ms: 1100 } as ScriptStep, { replay: 1, at: 1100 } as object as ScriptStep] },
  { id: 'b2', section: 1, ms: 2000, do: { handwrite: true } },
  { id: 'b3', section: [2, 3], say: '後來', ms: 3000, do: { handwrite: true, at: 500 } },
  { id: 'c1', segment: 'now', ms: 800, do: { turn: 'now' } as object as ScriptStep },
  { id: 'c2', section: 1, ms: 3000, do: { tell: '把按鈕變大', want: 'full' } as object as ScriptStep },
]
const script = { cast: { lab: { actor: 'then-now', props: writeProps() } }, steps: [] } as unknown as StageScript
ACTORS['then-now'] = thenNow as unknown as AnyActor
const plan = planDemo(demo, () => 9000)

const lab = thenNow as unknown as AnyActor
const apply = (state: unknown, step: object) => lab.apply!(state as never, lab.kinds.find((k) => k in step) as never, step as never)
const stateOf = (steps: object[]) => steps.reduce<unknown>(apply, lab.init!(writeProps() as never))

describe('示範動作寫給 stage.with 的演員(on)', () => {
  const two = { cast: { lab: { actor: 'then-now', props: writeProps() }, lab2: { actor: 'then-now', props: writeProps() } }, steps: [] } as unknown as StageScript
  const item = (o: object) => [{ id: 'w', segment: 's', do: o as ScriptStep }]
  it('on 指到 with 的演員就照那位演員檢查;沒寫 on 是 focus', () => {
    expect(() => checkDemoActions(item({ on: 'lab2', handwrite: true }), two, 'lab', 'x', false, [], ['lab2'])).not.toThrow()
    expect(() => checkDemoActions(item({ on: 'lab2', nope: true }), two, 'lab', 'x', false, [], ['lab2'])).toThrow('「lab2」沒有這個動作')
  })
  it('on 不是 focus 也不在 with 裡 → 載入時就擋下', () => {
    expect(() => checkDemoActions(item({ on: 'lab2', handwrite: true }), two, 'lab', 'x')).toThrow('不是 stage.focus')
  })
  it('舞台步驟(layout、spotlight)不算演員的動作', () => {
    expect(() => checkDemoActions(item({ layout: { rail: false }, spotlight: null } as object), two, 'lab', 'x', false, [], ['lab2'])).not.toThrow()
  })
})

describe('示範時間線', () => {
  it('寫錯在載入時指出項目', () => {
    expect(checkDemo(demo, 'x')).toBe(demo)
    expect(() => checkDemo([], 'x')).toThrow('至少一項')
    expect(() => checkDemo([{ id: 'a' }], 'x')).toThrow('segment')
    expect(() => checkDemo([{ id: 'a', segment: 's' }, { id: 'a' }], 'x')).toThrow('重複')
    expect(() => checkDemo([{ id: 'a', segment: 's', says: '拼錯' }], 'x')).toThrow('says')
    expect(() => checkDemoActions(demo, script, 'lab', 'x')).not.toThrow()
    expect(() => checkDemoActions([{ id: 'k', segment: 's', do: { craft: true } as object as ScriptStep }], script, 'lab', 'x')).toThrow('項目「k」')
    // 重設的大段從頭算:「現在」要靠自己的 turn
    expect(() => checkDemoActions([...demo, { id: 'd', segment: 'late', do: { craft: true } as object as ScriptStep }], script, 'lab', 'x')).toThrow('項目「d」')
  })

  it('項目長度、定位、沒有語音時字幕依字數', () => {
    expect(plan.lengths.slice(0, 3)).toEqual([9000, 500, 1000])
    expect(locate(plan, 9200)).toEqual({ index: 1, offsetMs: 200 })
    expect(locate(plan, 1e9)).toEqual({ index: 7, offsetMs: 3000 })
    expect(captionMs('結果額滿的場次，還是能報名。')).toBeGreaterThan(captionMs('好。'))
  })

  it('併進主時間軸:互動點那一步拉成整條示範,旁白與字幕排在清單的位置', () => {
    const raw = { cast: {}, steps: [{ checkpoint: '題', id: 'fix', live: true, narration: '開場', pause: 900 }, { wait: 1 }] } as unknown as StageScript
    const timed = withDemoTimeline(raw, [{ id: 'fix', demo }], { 開場: 9000, 後來: 100 })
    const total = timed.plans.fix.total
    expect(timed.script.steps[0]).toEqual({ checkpoint: '題', id: 'fix', live: true, ms: total, pause: 0 })
    expect(raw.steps[0]).toHaveProperty('narration', '開場')
    const speech = demoSpeech(timed.plans.fix, 400, { 開場: 9000, 後來: 100 })
    expect(speech.narrations).toEqual([{ at: 400, text: '開場' }, { at: 400 + timed.plans.fix.starts[5], text: '後來' }])
    expect(speech.captions[1]).toMatchObject({ from: 400 + timed.plans.fix.starts[5], to: 500 + timed.plans.fix.starts[5] })
  })

  it('demo 沒寫 live 或 stage.focus 在載入時報錯', () => {
    const step = { checkpoint: '題', id: 'fix', options: [{ label: 'a', steps: [] }], demo }
    const of = (extra: object) => () => momentsOf({ cast: {}, steps: [{ ...step, ...extra }] } as unknown as StageScript)
    expect(of({ stage: { focus: 'lab:code' } })).toThrow('live')
    expect(of({ live: true })).toThrow('stage.focus')
    expect(of({ live: true, stage: { focus: 'lab:code' } })).not.toThrow()
  })

  it('隨機亂跳:畫面的演員狀態等於從清單直接算的', () => {
    let seed = 7
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 3000; i++) {
      const segment = ['then', 'frame', 'now'][rand(3)]
      if (rand(4) === 0) {
        // 看別段:畫面停在那一段,和影片位置無關
        const view = { segment, offsetMs: rand(3000) }
        expect(startOf(plan, segment)).toBeGreaterThanOrEqual(0)
        expect(stateOf(screenOf(plan, 0, view).steps)).toMatchObject({ mode: segment })
        expect(screenOf(plan, rand(plan.total), view)).toEqual(screenOf(plan, 0, view))
        continue
      }
      const ms = rand(plan.total + 500) - 200
      const { index, offsetMs } = locate(plan, ms)
      // 直接算:從最近的重設點起,時間到了的動作依序做
      const now = plan.starts[index] + offsetMs
      const direct = demo.flatMap((item, k) => (k >= plan.resetAt[index] && k <= index ? actionsOf(item).filter((a) => plan.starts[k] + a.at <= now).map((a) => a.step) : []))
      expect(stateOf(screenOf(plan, ms).steps)).toEqual(stateOf(direct))
    }
  })
})

describe('示範走完後的畫面', () => {
  const two = planDemo([{ id: 'a', segment: 's', ms: 1000, do: [{ n: 1 }] }] as unknown as DemoItem[], () => 0)
  const tail = [{ at: 1500, step: { n: 2 } as unknown as ScriptStep }]

  it('後面的動作開始前是示範做完的樣子,開始後接著演', () => {
    expect(screenAfter(two, 1200, tail)).toBeNull()
    const after = screenAfter(two, 1600, tail)!
    expect(after.steps).toEqual([{ n: 1, ms: 1 }, { n: 2 }])
    expect(after.from).toBe(101)
  })
})

describe('角色台詞(voice.speakers)在 demo 項目裡', () => {
  const speakers = { man: { voice: 'Puck' } }
  const dur: Record<string, number> = { 旁白: 4000, 台詞: 1500, 台詞二: 1000 }
  const item = (extra: object) => ({ id: 'a', segment: 's', say: '旁白', do: [{ on: 'man', say: '台詞', at: 500 }], ...extra }) as unknown as DemoItem
  const speech = (focus?: string) => ({ speakers, focus, ms: (t: string) => dur[t] })

  it('台詞排在旁白念完之後(旁白不暫停),項目長度延長到台詞念完', () => {
    const [l] = planLines(item({}), speech())
    expect(l).toMatchObject({ k: 0, text: '台詞', at: 150 + 4000 + 200, ms: 1500 })
    expect(planDemo([item({})], () => 4000, speech()).lengths[0]).toBe(l.at + 1500 + 300)
  })

  it('旁白沒有語音時退回字幕時間(sayMs),台詞不壓在字幕上', () => {
    const noVoice = { speakers, ms: (t: string) => (t === '旁白' ? undefined : dur[t]) }
    const [l] = planLines(item({}), noVoice, () => 3000)
    expect(l.at).toBe(150 + 3000 + 200)
    expect(planDemo([item({})], () => 3000, noVoice).lines[0][0].at).toBe(l.at)
  })

  it('瞬間重播:layout 步驟帶 replay 旗標,其他步驟只加 ms:1', () => {
    expect(instantStep({ layout: { place: {} }, ms: 0 } as unknown as ScriptStep)).toMatchObject({ ms: 1, replay: true })
    expect(instantStep({ n: 1 } as unknown as ScriptStep)).toEqual({ n: 1, ms: 1 })
  })

  it('沒有旁白語音時依動作的 at;do 沒寫 on 用 focus;不是 speakers 的演員、沒音檔的不排', () => {
    const only = item({ say: undefined, do: [{ say: '台詞二', at: 800 }, { on: 'other', say: '台詞', at: 0 }, { on: 'man', say: '沒音檔', at: 0 }] })
    expect(planLines(only, speech('man')).map((l) => [l.text, l.at])).toEqual([['台詞二', 800 + LINE_DELAY]])
    expect(planLines(only, speech())).toEqual([])
    expect(planLines(only, undefined)).toEqual([])
    // 沒音檔時不影響長度
    expect(planDemo([item({ do: [{ on: 'man', say: '沒音檔', at: 100 }] })], () => 4000, speech()).lengths[0]).toBe(4000)
  })

  it('兩句台詞互相不重疊', () => {
    const two = item({ say: undefined, do: [{ on: 'man', say: '台詞', at: 0 }, { on: 'man', say: '台詞二', at: 100 }] })
    const [a, b] = planLines(two, speech())
    expect(b.at).toBeGreaterThanOrEqual(a.at + a.ms)
  })

  it('withDemoTimeline / demoSpeech:台詞併進旁白清單(無字幕);沒有 speakers 時行為不變', () => {
    const raw = { cast: {}, voice: { speakers }, steps: [{ checkpoint: '題', id: 'fix', live: true }] } as unknown as StageScript
    const timed = withDemoTimeline(raw, [{ id: 'fix', demo: [item({})], stage: { focus: 'man:x' } }], dur)
    const sp = demoSpeech(timed.plans.fix, 1000, dur)
    expect(sp.narrations).toEqual([{ at: 1000, text: '旁白' }, { at: 1000 + 4350, text: '台詞' }])
    expect(sp.captions).toHaveLength(1)
    const plain = withDemoTimeline({ ...raw, voice: undefined } as StageScript, [{ id: 'fix', demo: [item({})] }], dur)
    expect(demoSpeech(plain.plans.fix, 0, dur).narrations).toEqual([{ at: 0, text: '旁白' }])
  })

  it('flattenDemos:台詞的動作挪到旁白之後,旁白不放在台詞那一步', () => {
    const raw = { cast: { man: { actor: 'person' } }, voice: { speakers }, steps: [{ checkpoint: '題', id: 'fix', live: true, stage: { focus: 'man' } }] } as unknown as StageScript
    const flat = flattenDemos(raw, [{ id: 'fix', demo: [item({})], stage: { focus: 'man' } }], dur)
    const steps = flat.steps as unknown as Record<string, unknown>[]
    const line = steps.find((x) => x.say === '台詞')!
    expect(line.narration).toBeUndefined()
    expect(steps.some((x) => x.narration === '旁白')).toBe(true)
    expect(steps.indexOf(line)).toBeGreaterThan(steps.findIndex((x) => x.narration === '旁白'))
    // 台詞那一步之前的長度 = 旁白念完 + 間隔 - LINE_DELAY
    const before = steps.slice(1, steps.indexOf(line)).reduce((m, x) => m + Number(x.ms ?? 0), 0)
    expect(before).toBe(150 + 4000 + 200 - LINE_DELAY)
  })
})
