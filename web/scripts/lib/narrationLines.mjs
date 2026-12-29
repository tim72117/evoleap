// narrationLines.mjs — voice.mjs 的純函式:腳本裡哪些句子要有語音、哪些沿用舊音檔(不讀寫任何東西,可單獨測試)。
import { lowerItem, newLowered } from '../../src/studio/interactive/sceneLines.mjs'

// 互動點自動示範的台詞欄位:demo 是扁平的項目清單(台詞在 say,沒台詞的略過;live/README.md);
// demoNarration 是「示範段落 → 台詞」,也收清單寫法(每項是字串或帶台詞的物件)
const DEMO_KEYS = ['demoNarration', 'demo']
const LINE_KEYS = ['narration', 'line', 'say', 'text']

/** 腳本的步驟清單;章節格式(chapters → scenes → content)等同一個帶 demo 的互動點 */
export function stepsOf(script) {
  if (!script?.chapters) return script?.steps || []
  const low = newLowered(script.speakers, script)
  const demo = script.chapters.flatMap((c) => (c.scenes || []).flatMap((s) => (s.content || []).map((it) => lowerItem(it, s.id, low))))
  return [{ checkpoint: script.player?.title ?? script.title, id: script.player?.id ?? 'lesson', stage: script.player?.stage, demo }]
}

/** 一個步驟(或子腳本)上的示範台詞 */
export function demoLines(step) {
  const out = []
  for (const key of DEMO_KEYS) {
    const v = step?.[key]
    if (!v || typeof v !== 'object') continue
    // demoNarration 的物件是「段落 → 台詞或項目」;demo 只收清單,免得誤收別的設定物件
    if (!Array.isArray(v) && key !== 'demoNarration') continue
    for (const item of Object.values(v)) {
      if (item?.voice === false) continue // 這一句明寫不配音
      // 清單的一項除了自己的台詞,還可以有 lines:同一步裡後面接著講的句子
      for (const one of [item, ...(Array.isArray(item?.lines) ? item.lines : [])]) {
        const line = typeof one === 'string' ? (key === 'demoNarration' ? one : null) : LINE_KEYS.map((k) => one?.[k]).find((x) => typeof x === 'string')
        if (line) out.push(line)
      }
    }
  }
  return out
}

// 兒童版的互動寫在步驟裡面(互動點的 options[].steps、子腳本的 interact.spots / done),也要有語音:整份往下找所有 narration;
// 停下來等孩子點時念的題目(有選項的 checkpoint、子腳本的 interact.prompt)、拖曳完成任務念的話(say、else)也是
function deepNarrations(v, out = []) {
  if (Array.isArray(v)) v.forEach((x) => deepNarrations(x, out))
  else if (v && typeof v === 'object') {
    const demo = demoLines(v)
    for (const [k, x] of Object.entries(v)) {
      if (DEMO_KEYS.includes(k) && demo.length) continue
      if (typeof x === 'string' && (k === 'narration' || k === 'prompt' || (k === 'checkpoint' && v.options))) out.push(x)
      else if (k === 'say' && x && typeof x === 'object' && !Array.isArray(x)) out.push(...Object.values(x).filter((s) => typeof s === 'string'))
      else if (k === 'else' && typeof x === 'string') out.push(x)
      else deepNarrations(x, out)
    }
    out.push(...demo)
  }
  return out
}

// 其他腳本:最外層步驟的 narration;互動點(有 id 的 checkpoint)再加選項回應與示範(skip);任何步驟的示範台詞。
// 自己打字的回應(free)內容不固定,不產生
const topLevel = (steps) =>
  (steps || []).flatMap((s) => [
    s.narration,
    ...demoLines(s),
    ...(s.id && s.checkpoint ? [...(s.options || []).flatMap((o) => (o.steps || []).map((x) => x.narration)), ...(s.skip?.steps || []).map((x) => x.narration)] : []),
  ])

/** 一份腳本要有語音的句子(依出現順序、不重複)。teacher 是 src/live/teacher.json */
export function narrationLines(script, { kids = false, teacher = {} } = {}) {
  const intro = script.teacher ? [script.teacher.greeting ?? teacher.greeting, script.teacher.line] : []
  const all = [...intro, ...(kids ? deepNarrations({ steps: stepsOf(script), interact: script.interact }) : topLevel(stepsOf(script)))]
  return [...new Set(all.filter(Boolean))]
}

/**
 * 這一句可沿用的舊音檔項目:自己清單裡同一個音檔的項目整個沿用(手動改短的 ms、levels 都保留),
 * 手動接過來的項目(isHandEdited)也沿用,否則用同資料夾其他腳本的;都沒有回 undefined(要產生)
 */
export function reusableClip(text, file, oldClips, shared, handEdited = () => false) {
  const prev = oldClips?.[text]
  // 檔名是文字與語音設定的雜湊:腳本搬了資料夾(例如拿掉 lab/),舊資料夾裡同名的音檔就是同一段,照樣沿用
  const name = (f) => f?.split('/').pop()
  if (prev && (name(prev.file) === name(file) || handEdited(prev))) return prev
  return shared?.[file]
}

/**
 * 手動接過來的項目:音檔剪短(ms 改小)後掛到改短的句子上,檔名還是原句的雜湊,和現在這句對不上。
 * 只在清單的聲音設定和現在相同、不是整段錄(take)時才認;ownFiles 是這句在各種旗標下本工具會取的檔名(對得上代表是設定變了,要重錄)
 */
export function isHandEdited(clip, { manifest, cfg, prefix, ownFiles }) {
  if (!manifest || manifest.take || manifest.model !== cfg.model || manifest.voice !== cfg.voice || manifest.style !== cfg.style) return false
  const name = clip.file.startsWith(`${prefix}/`) ? clip.file.slice(prefix.length + 1) : ''
  return /^[0-9a-f]{12}\.mp3$/.test(name) && !ownFiles.includes(clip.file)
}

/**
 * 互動點 demo 裡的角色台詞:demo[].do 的動作 { on, say: "…" },on 沒寫就是互動點 stage.focus 的演員(和舞台、檢查工具一致)。
 * 只收 voice.speakers 列出的演員的台詞;回傳 { lines: [{ text, who, step, where }], problems: [{ step, msg }] }(step 是第幾步,從 1 算)。
 * 項目自己的 say(旁白)不在這裡;台詞和旁白(同一項的 say 或 narrationTexts 裡任何一句)文字相同時回報問題,因為音檔以文字對應,分不出是誰念的。
 */
export function demoSpeakerLines(script, narrationTexts = []) {
  const speakers = script?.voice?.speakers || {}
  const out = { lines: [], problems: [] }
  // 章節台詞裡 voice:true 的句子:用說話者的聲音(voice.speakers 沒列就用腳本聲音)
  for (const [i, s] of stepsOf(script).entries()) {
    for (const item of Array.isArray(s?.demo) ? s.demo : []) {
      for (const l of item?.spoken ?? []) if (!out.lines.some((x) => x.text === l.text)) out.lines.push({ text: l.text, who: l.who, step: i + 1, where: `demo[${item.id}]` })
    }
  }
  if (!Object.keys(speakers).length) return out
  const narr = new Set(narrationTexts)
  // 沒寫 on 又沒有 stage.focus 時,只有 cast 裡有多位配音演員(分不出是誰)才要求寫 on;其餘情況舞台也不會配音這句,靜默略過
  const castIds = script.cast ? Object.keys(script.cast) : Object.keys(speakers)
  const ambiguous = castIds.filter((id) => speakers[id]).length > 1
  for (const [i, s] of stepsOf(script).entries()) {
    if (!s?.checkpoint || !Array.isArray(s.demo)) continue
    const focus = typeof s.stage?.focus === 'string' ? s.stage.focus.split(':')[0] : undefined
    for (const [j, item] of s.demo.entries()) {
      for (const a of [item?.do ?? []].flat()) {
        if (!a || typeof a !== 'object' || typeof a.say !== 'string' || item.muted?.includes(a.say)) continue
        const where = `demo[${item?.id ?? j}]`
        const who = a.on ?? focus
        if (!who) { if (ambiguous) out.problems.push({ step: i + 1, msg: `${where}:有角色配音(voice.speakers)時,do 裡的 say 要寫 on 指定是誰說的(互動點也沒有 stage.focus 可預設)` }); continue }
        if (!speakers[who]) continue
        if (a.say === item.say || narr.has(a.say)) { out.problems.push({ step: i + 1, msg: `${where}:台詞「${a.say}」和某段旁白的文字一樣,請改其中一句` }); continue }
        if (!out.lines.some((l) => l.text === a.say && l.who === who)) out.lines.push({ text: a.say, who, step: i + 1, where })
      }
    }
  }
  // 同一句台詞不能分給兩位演員(音檔以文字對應)
  const seen = new Map()
  for (const l of out.lines) {
    if (seen.has(l.text) && seen.get(l.text) !== l.who) out.problems.push({ step: l.step, msg: `${l.where}:台詞「${l.text}」同時出現在「${seen.get(l.text)}」與「${l.who}」,請改其中一句` })
    seen.set(l.text, l.who)
  }
  return out
}
