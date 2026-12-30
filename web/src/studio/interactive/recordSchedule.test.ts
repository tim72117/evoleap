import { describe, expect, it } from 'vitest'
import type { StageScript } from '../../live/types'
import { LINE_DELAY, type DemoItem } from './demoEngine'
import { demoSpeech, flattenDemos, withDemoTimeline } from './demoTimeline'

// 錄影(flattenDemos 展開成主時間軸)與播放(demoSpeech 的旁白/台詞清單)是同一份排程:
// 每句台詞在錄影時間軸上的開始 = 展開後那一步的開始 + LINE_DELAY = 播放排好的時間。
const speakers = { man: { voice: 'Puck' }, girl: { voice: 'Kore' } }
const dur: Record<string, number> = { 旁白一: 4000, 台詞甲: 1500, 台詞乙: 1000, 旁白二: 2000, 台詞丙: 800 }
const items = [
  { id: 'a', segment: 's', say: '旁白一', do: [{ on: 'man', say: '台詞甲', at: 500 }, { on: 'girl', say: '台詞乙', at: 600 }] },
  { id: 'b', segment: 's', say: '旁白二', ms: 500, do: [{ on: 'girl', say: '台詞丙', at: 0 }] },
] as unknown as DemoItem[]
const raw = { cast: { man: { actor: 'person' }, girl: { actor: 'person' } }, voice: { speakers }, steps: [{ checkpoint: '題', id: 'fix', live: true, stage: { focus: 'man' } }] } as unknown as StageScript
const demos = [{ id: 'fix', demo: items, stage: { focus: 'man' } }]

describe('錄影時間軸與播放排程一致', () => {
  it('每句台詞:展開後那一步開始 + LINE_DELAY = demoSpeech 的時間;台詞彼此、與旁白不重疊', () => {
    const { plans } = withDemoTimeline(raw, demos, dur)
    const sp = demoSpeech(plans.fix, 0, dur).narrations
    const flat = flattenDemos(raw, demos, dur).steps as unknown as Record<string, unknown>[]
    let t = 0
    const started: Record<string, number> = {}
    for (const s of flat) {
      if (typeof s.say === 'string') started[s.say] = t + LINE_DELAY
      t += Number(s.ms ?? 0) + Number(s.pause ?? 0)
    }
    for (const text of ['台詞甲', '台詞乙', '台詞丙']) expect(started[text]).toBe(sp.find((n) => n.text === text)!.at)
    // 時間上沒有任何兩段(旁白 + 台詞)重疊
    const sorted = [...sp].sort((a, b) => a.at - b.at)
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].at).toBeGreaterThanOrEqual(sorted[i - 1].at + dur[sorted[i - 1].text])
  })

  it('台詞被推後時,錄影的動作順序仍與撰寫順序一致(後面的動作不會跑到台詞前面)', () => {
    const its = [{ id: 'a', say: '旁白一', do: [{ on: 'man', say: '台詞甲', at: 0 }, { on: 'man', say: '台詞乙', at: 0 }, { on: 'girl', mark: 'x', at: 500 }] }] as unknown as DemoItem[]
    const flat = flattenDemos(raw, [{ id: 'fix', demo: its, stage: { focus: 'man' } }], dur).steps as unknown as Record<string, unknown>[]
    const order = flat.map((s) => (typeof s.say === 'string' && s.say.startsWith('台詞') ? s.say : s.mark === 'x' ? 'x' : '')).filter(Boolean)
    expect(order).toEqual(['台詞甲', '台詞乙', 'x'])
  })
})

describe('示範裡的換景寫了 mid', () => {
  it('錄影展開時拿掉:和即時播放一樣照一般換景淡化', () => {
    const its = [{ id: 'a', do: [{ scenery: { mood: 'night' }, mid: true, at: 0 }] }] as unknown as DemoItem[]
    const flat = flattenDemos(raw, [{ id: 'fix', demo: its, stage: { focus: 'man' } }], dur).steps as unknown as Record<string, unknown>[]
    const change = flat.find((s) => 'scenery' in s)!
    expect(change).not.toHaveProperty('mid')
    expect(change.fadeMs).toBe(800)
  })
})
