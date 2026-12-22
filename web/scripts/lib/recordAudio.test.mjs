// 執行:node --test scripts/lib/recordAudio.test.mjs(不呼叫 ffmpeg、API)
import assert from 'node:assert/strict'
import test from 'node:test'
import { findOverlaps, missingSpeakerClips, planAudio, speakerLines, splitMissingByRange } from './recordAudio.mjs'

const script = {
  cast: { man: { actor: 'person' }, girl: { actor: 'person' } },
  voice: { speakers: { man: { voice: 'Puck' }, girl: { voice: 'Kore' } } },
  steps: [
    { narration: '旁白一' },
    { on: 'man', say: '頂層台詞' },
    { on: 'other', say: '不是 speaker' },
    { checkpoint: '題', id: 'x', stage: { focus: 'girl' }, demo: [{ id: 'd1', say: '示範旁白', do: [{ say: 'demo 台詞', at: 100 }, { on: 'man', say: '另一句' }] }] },
  ],
}
const clips = {
  旁白一: { file: 'a.mp3', ms: 3000 },
  頂層台詞: { file: 'b.mp3', ms: 1000 },
  示範旁白: { file: 'c.mp3', ms: 2000 },
  'demo 台詞': { file: 'd.mp3', ms: 1200 },
  另一句: { file: 'e.mp3', ms: 500 },
}

test('收集角色台詞:頂層 say 與 demo 內 say(on 預設 focus),非 speakers 的略過', () => {
  assert.deepEqual(speakerLines(script).map((l) => [l.text, l.who]), [['頂層台詞', 'man'], ['demo 台詞', 'girl'], ['另一句', 'man']])
  assert.deepEqual(speakerLines({ steps: [{ on: 'a', say: 'x' }] }), []) // 沒有 speakers
})

test('旁白 + 頂層 say + demo 內 say 混合排程:同一份時間表,依序不重疊', () => {
  // narrations 就是舞台的 stage.narrations:旁白、頂層台詞(步驟開始 + 300)、demo 台詞(planLines 排好)
  const narrations = [
    { at: 4850, text: '示範旁白' }, // 故意亂序
    { at: 150, text: '旁白一' },
    { at: 3650, text: '頂層台詞' },
    { at: 6850, text: 'demo 台詞' },
    { at: 8050, text: '另一句' },
  ]
  const plan = planAudio(narrations, clips, 0, 20000)
  assert.deepEqual(plan.map((p) => [p.file, p.delay]), [['a.mp3', 150], ['b.mp3', 3650], ['c.mp3', 4850], ['d.mp3', 6850], ['e.mp3', 8050]])
  assert.deepEqual(findOverlaps(plan), [])
})

test('重疊會被偵測出來', () => {
  const plan = planAudio([{ at: 0, text: '旁白一' }, { at: 2500, text: '頂層台詞' }], clips, 0, 9000)
  assert.deepEqual(findOverlaps(plan), [{ a: '旁白一', b: '頂層台詞', ms: 500 }])
})

test('錄影範圍:範圍外的丟掉,範圍開頭已播過的用 skip 裁掉', () => {
  const narrations = [{ at: 150, text: '旁白一' }, { at: 3650, text: '頂層台詞' }, { at: 4000, text: '示範旁白' }]
  const plan = planAudio(narrations, clips, 1000, 4000)
  assert.deepEqual(plan.map((p) => [p.file, p.delay, p.skip]), [['a.mp3', 0, 850], ['b.mp3', 2650, 0]])
})

test('缺台詞音檔:有 speakers 時列出缺的,沒有 speakers 的舊腳本不管', () => {
  const { 'demo 台詞': _a, 另一句: _b, ...rest } = clips
  assert.deepEqual(missingSpeakerClips(script, { clips: rest }), ['demo 台詞', '另一句'])
  assert.deepEqual(missingSpeakerClips(script, null), ['頂層台詞', 'demo 台詞', '另一句'])
  assert.deepEqual(missingSpeakerClips(script, { clips }), [])
  const old = { cast: {}, steps: [{ narration: '旁白一' }, { on: 'man', say: '頂層台詞' }] }
  assert.deepEqual(missingSpeakerClips(old, { clips: {} }), [])
  assert.deepEqual(missingSpeakerClips(old, null), [])
})

test('缺音檔只在錄影範圍內才算:範圍外只警告', () => {
  const narrations = [{ at: 1000, text: 'A' }, { at: 9000, text: 'B' }]
  assert.deepEqual(splitMissingByRange(['A', 'B'], narrations, 0, 5000), { needed: ['A'], skipped: ['B'] })
  assert.deepEqual(splitMissingByRange(['A', 'B'], narrations, 0, 20000), { needed: ['A', 'B'], skipped: [] })
})
