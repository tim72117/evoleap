// 執行:node --test scripts/lib/voice.test.mjs(不呼叫任何 API)
import assert from 'node:assert/strict'
import test from 'node:test'
import { addLevels, levelsOf, rmsFrames } from './levels.mjs'
import { demoSpeakerLines, isHandEdited, narrationLines, reusableClip } from './narrationLines.mjs'

const script = {
  steps: [
    { narration: '甲', checkpoint: '點', id: 'a', demoNarration: { x: '示範一', y: '示範二' }, options: [{ steps: [{ narration: '回應' }] }], skip: { steps: [{ narration: '略過' }] } },
    { narration: '甲' },
    { demo: [{ cue: 'x', narration: '清單一' }, { cue: 'y' }, { cue: 'z', say: '清單二' }] },
  ],
}

test('收集步驟、互動點回應與示範台詞', () => {
  const want = ['甲', '示範一', '示範二', '回應', '略過', '清單一', '清單二']
  assert.deepEqual(narrationLines(script), want)
  assert.deepEqual(new Set(narrationLines(script, { kids: true })), new Set([...want, '點']))
})

test('互動示範的扁平清單:只收 say,順序照清單', () => {
  const demo = [{ id: 'a-1', segment: 'a', section: 1, say: '一', do: { go: true, at: 5 } }, { id: 'a-2', ms: 100 }, { id: 'b-1', segment: 'b', reset: false, say: '二' }]
  assert.deepEqual(narrationLines({ steps: [{ id: 'p', checkpoint: '點', narration: '一', demo }] }), ['一', '二'])
})

test('老師開場', () => {
  assert.deepEqual(narrationLines({ teacher: { line: '這一課' }, steps: [] }, { teacher: { greeting: '嗨' } }), ['嗨', '這一課'])
})

test('同一個音檔的舊項目整個沿用(手動改短的 ms 保留)', () => {
  const old = { 甲: { file: 'l0/a.mp3', ms: 100, levels: '9' } }
  assert.equal(reusableClip('甲', 'l0/a.mp3', old, { 'l0/a.mp3': { file: 'l0/a.mp3', ms: 999 } }), old.甲)
  assert.equal(reusableClip('甲', 'l0/b.mp3', old, {}), undefined)
})

test('剪短後掛到改短句子上的項目要沿用;聲音設定改了則重錄', () => {
  const cfg = { model: 'm', voice: 'v', style: 's' }
  const clip = { file: 'l0/0123456789ab.mp3', ms: 100 }
  const ctx = { manifest: cfg, cfg, prefix: 'l0', ownFiles: ['l0/ffffffffffff.mp3'] }
  const edited = (c) => isHandEdited(c, ctx)
  assert.equal(reusableClip('甲', 'l0/ffffffffffff.mp3', { 甲: clip }, {}, edited), clip)
  assert.equal(isHandEdited(clip, { ...ctx, cfg: { ...cfg, voice: '別的' } }), false)
  assert.equal(isHandEdited(clip, { ...ctx, ownFiles: [clip.file] }), false)
  assert.equal(isHandEdited({ file: 'l0/0123456789ab-01234567.mp3' }, ctx), false)
})

test('levels:0..9、已有的保留、依 ms 截短', async () => {
  assert.equal(rmsFrames(new Int16Array(1000).fill(10)).length, 3)
  assert.deepEqual(levelsOf({ a: [0, 100, 100] }), { a: '099' })
  const clips = { 舊: { file: 'a', ms: 100, levels: '12' }, 新: { file: 'b', ms: 100 } }
  const opts = { ffmpeg: () => true, decodePcm: () => new Int16Array(1600).fill(1000) }
  const out = await addLevels(clips, async () => null, opts)
  assert.equal(out.舊, clips.舊)
  assert.equal(out.新.levels, '99')
  const warned = []
  assert.equal(await addLevels(clips, async () => null, { ffmpeg: () => false, warn: (m) => warned.push(m) }), clips)
  assert.equal(warned.length, 1)
})

test('互動點 demo 裡的角色台詞:依 voice.speakers 收,on 沒寫用 stage.focus,和旁白同文字回報問題', () => {
  const speakers = { man: { voice: 'Puck' }, bot: { voice: 'Kore' } }
  const demo = [
    { id: 'a', say: '旁白一', do: [{ on: 'man', say: '台詞甲', at: 500 }, { say: '台詞乙', at: 900 }, { on: 'other', say: '沒配音', at: 1 }] },
    { id: 'b', do: { on: 'man', say: '台詞甲' } },
  ]
  const step = { checkpoint: '點', stage: { focus: 'bot:chat' }, demo }
  const r = demoSpeakerLines({ voice: { speakers }, steps: [{}, step] })
  assert.deepEqual(r.lines.map((l) => [l.text, l.who, l.step]), [['台詞甲', 'man', 2], ['台詞乙', 'bot', 2]])
  assert.deepEqual(r.problems, [])
  // 沒配音設定:一律不收
  assert.deepEqual(demoSpeakerLines({ steps: [step] }).lines, [])
  // 和項目旁白或其他旁白同文字、沒有 on 又沒有 focus
  const bad = demoSpeakerLines({ voice: { speakers }, steps: [{ checkpoint: '點', demo: [{ id: 'x', say: '同一句', do: [{ on: 'man', say: '同一句' }, { say: '誰說的' }, { on: 'bot', say: '別處旁白' }] }] }] }, ['別處旁白'])
  assert.equal(bad.problems.length, 3)
  assert.equal(bad.lines.length, 0)
  // 沒有 stage.focus 的 say 不一定屬於配音演員:cast 只有一位(或沒有)配音演員時靜默略過,多位時才要求 on
  const loose = { checkpoint: '點', demo: [{ id: 'x', do: [{ say: '路人話' }] }] }
  assert.deepEqual(demoSpeakerLines({ voice: { speakers }, cast: { man: {}, tv: {} }, steps: [loose] }), { lines: [], problems: [] })
  assert.equal(demoSpeakerLines({ voice: { speakers }, cast: { man: {}, bot: {} }, steps: [loose] }).problems.length, 1)
  // 同一句分給兩位演員
  const two = demoSpeakerLines({ voice: { speakers }, steps: [{ checkpoint: '點', demo: [{ id: 'x', do: [{ on: 'man', say: '一樣' }, { on: 'bot', say: '一樣' }] }] }] })
  assert.equal(two.problems.length, 1)
})
