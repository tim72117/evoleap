// 章節格式 content 項目的台詞清單 lines[] → 內部結構(say、do、cast.<演員>.props.asks)。格式說明見
// server/internal/scriptscene/lines.go,行為與錯誤訊息要一致。寫成 .mjs:前端與 scripts/voice.mjs 共用。
const GAP_SEND = 7000
const GAP_OTHER = 800
const isObj = (x) => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x) => (typeof x === 'string' ? x : '')

/** 行上的屬性;沒寫用 speakers.<who> 的預設 */
export const speakerProp = (speakers, line, key) => (key in line ? line[key] : speakers?.[line.who]?.[key])

export const newLowered = (speakers, script) => ({ speakers: speakers ?? {}, asks: {}, scene: {}, actor: {}, cast: script?.cast, block: newBlockState(script) })

// ---------- 場景走位(場景的 blocking 欄位與 lines 裡的走位行) ----------
// 格式說明見 server/internal/scriptscene/blocking.go,行為與錯誤訊息要一致。和腳本頂層的 blocking(前後景輪換)是兩回事。
const FRONT_Z = 20
const WAS_FRONT_Z = 2
const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v])

export const newBlockState = (script) => ({ base: str(script?.player?.stage?.focus).split(':')[0], front: '', off: new Set(), seen: new Set(), fronts: new Set(), declared: false })

/** 把一次變更疊到狀態上,回傳起始狀態動作 */
export function applyBlocking(b, raw, cast, where) {
  const bad = (msg) => new Error(`${where}的 blocking${msg}`)
  if (!isObj(raw)) throw bad(' 必須是物件')
  for (const k of Object.keys(raw).sort()) if (!['base', 'front', 'in', 'off', 'state'].includes(k)) throw bad(` 不認得「${k}」(只有 base、front、in、off、state)`)
  const known = (id) => typeof id === 'string' && id !== '' && (!cast || id in cast)
  const check = (key, v) => {
    if (!known(v)) throw bad(`.${key}「${v}」不是 cast 裡的演員`)
    return v
  }
  const one = (key) => (raw[key] === undefined || raw[key] === null ? '' : check(key, raw[key]))
  const many = (key) => (key in raw ? (Array.isArray(raw[key]) ? raw[key] : [raw[key]]).map((x) => check(key, x)) : [])
  const base = one('base')
  const front = one('front')
  const enters = many('in')
  for (const id of many('off')) {
    if (id === base || id === front || enters.includes(id)) throw bad(`:「${id}」不能同時不在場又上場`)
    b.off.add(id)
    b.seen.add(id)
    if (b.base === id) b.base = ''
    if (b.front === id) b.front = ''
  }
  const enter = (id) => {
    b.off.delete(id)
    b.seen.add(id)
  }
  if (base) {
    const old = b.base
    if (old && old !== base && !enters.includes(old) && old !== front) {
      b.off.add(old)
      b.seen.add(old)
    }
    b.base = base
    enter(base)
  }
  enters.forEach(enter)
  if ('front' in raw) {
    b.front = front
    if (front) {
      enter(front)
      b.fronts.add(front)
    }
  }
  b.declared = true
  if (!('state' in raw)) return []
  if (!isObj(raw.state)) throw bad('.state 要寫 {演員: 動作}')
  return Object.keys(raw.state).sort().flatMap((id) => {
    if (!known(id)) throw bad(`.state「${id}」不是 cast 裡的演員`)
    return list(raw.state[id]).map((a) => {
      if (!isObj(a)) throw bad(`.state.${id} 要是動作物件`)
      return { ...a, on: id }
    })
  })
}

/** 整支第一個場景的走位寫進 cast.hidden:第 0 格就成立(排位步驟晚一拍且帶淡出入,會閃出不在場的演員) */
export function openingCast(b, cast) {
  const out = { ...cast }
  for (const id of b.seen) {
    if (!isObj(out[id])) continue
    const { hidden: _, ...rest } = out[id]
    out[id] = b.off.has(id) ? { ...rest, hidden: true } : rest
  }
  return out
}

/** 目前走位的完整 layout 步驟(hold:學員接手操作時照舊) */
export function blockLayout(b) {
  const place = {}
  for (const id of [...b.seen].sort()) {
    place[id] = { show: !b.off.has(id), hold: true, ...(id === b.base ? { slot: 'base' } : {}), ...(b.fronts.has(id) ? { z: id === b.front ? FRONT_Z : WAS_FRONT_Z } : {}) }
  }
  return { layout: { place } }
}

/** 把場景開始時的走位放進第一個項目與場景的進場動作;改的是傳進來的淺拷貝 */
export function blockScene(sc, first, layout, acts) {
  const head = [layout, ...acts]
  first.do = [...head.map((a) => ({ ...a, at: 0 })), ...list(first.do)]
  if (sc.entry?.flow != null) sc.entry = { ...sc.entry, flow: [...head, ...list(sc.entry.flow)] }
  else sc.initial = [...head, ...list(sc.initial)]
}

/** 一個項目的 lines 降成 say、do;沒寫 lines 原樣回傳。送出的話記進 out */
export function lowerItem(item, sceneId, out) {
  if (!('lines' in item)) return item
  const { id, lines } = item
  if (!Array.isArray(lines)) throw new Error(`項目「${id}」的 lines 必須是陣列`)
  for (const k of ['do', 'say']) if (k in item) throw new Error(`項目「${id}」的 lines 和 ${k} 不能同時寫`)
  const { lines: _, ...flat } = item
  const acts = []
  const spoken = []
  const muted = []
  let ask
  let to = ''
  let askAt = 0, replyAt = 0, prevAt = 0, prevGap = 0, sends = 0
  let first = true
  const timeOf = (l) => {
    const at = typeof l.at === 'number' ? l.at : l.with === true ? prevAt : first ? 0 : prevAt + prevGap
    first = false
    prevAt = at
    prevGap = GAP_OTHER
    return at
  }
  lines.forEach((l, i) => {
    const bad = (msg) => new Error(`項目「${id}」的 lines 第 ${i + 1} 行${msg}`)
    if (!isObj(l)) throw bad('必須是物件')
    if ('blocking' in l) {
      for (const k of Object.keys(l)) if (!['blocking', 'at', 'with', 'ms'].includes(k)) throw bad(`是走位行,不能寫 ${k}`)
      const stateActs = applyBlocking(out.block, l.blocking, out.cast, `項目「${id}」的 lines 第 ${i + 1} 行`)
      const step = blockLayout(out.block)
      if ('ms' in l) step.layout.ms = l.ms
      const at = timeOf(l)
      acts.push({ ...step, at }, ...stateActs.map((a) => ({ ...a, at })))
      return
    }
    const who = str(l.who)
    let re = str(l.re)
    const isText = typeof l.text === 'string'
    const via = str(speakerProp(out.speakers, l, 'via'))
    const voiceProp = speakerProp(out.speakers, l, 'voice')
    const voice = voiceProp === true
    if (isText && via === 'narration') {
      if ('say' in flat) throw bad('是第二句旁白:一個項目只能有一句,請拆成兩個項目')
      flat.say = l.text
      if (!voice) flat.voice = false
      return
    }
    if (isText && via === 'send') {
      const target = str(speakerProp(out.speakers, l, 'to'))
      if (!l.text || !target) throw bad('要送出,需要非空的 text 與 to(接收的演員)')
      sends++
      const key = str(l.key) || `${id}-p${sends}`
      out.asks[target] ??= {}
      if (key in out.asks[target]) throw bad(`的代號「${key}」重複`)
      ask = { prompt: l.text, label: str(l.label) || [...l.text].slice(0, 20).join(''), autoApply: true, when: '.af-fab', ...(isObj(l.ask) ? l.ask : {}) }
      for (const k of ['autoApply', 'when']) if (k in l) ask[k] = l[k]
      out.asks[target][key] = ask
      ;(out.scene[sceneId] ??= []).push(key)
      out.actor[sceneId] = target
      to = target
      if (l.play !== false) {
        askAt = timeOf(l)
        prevGap = GAP_SEND
        replyAt = askAt
        acts.push({ aiSend: key, at: askAt, on: target })
        if (voice) spoken.push({ text: l.text, at: askAt, who })
      }
      return
    }
    let step
    if (isText) {
      step = { say: l.text }
      if (who && who === to && via !== 'say' && !re) re = 'reply'
    } else {
      if (!isObj(l.do)) throw bad('要寫 text(一句話)或 do(動作)')
      step = { ...l.do }
    }
    if (re) {
      if (!ask) throw bad('寫了 re,前面要有送出的話')
      if ('ms' in l) step.ms = l.ms
      if (re === 'reply') {
        ;(ask.reply ??= []).push(step)
        if (isText && voice) spoken.push({ text: l.text, at: replyAt, who })
        replyAt += typeof step.ms === 'number' ? step.ms : 0
      } else if (re === 'done') {
        if (who) step.on = who
        ;(ask.result ??= []).push(step)
      } else throw bad('的 re 只能是 reply 或 done')
      return
    }
    if (who) step.on = who
    if ('ms' in l) step.ms = l.ms
    const at = timeOf(l)
    step.at = at
    acts.push(step)
    // 演員的 say:voice.speakers 本來就會配音;這裡只記「額外要配」與「明寫不配」
    if (isText && voice) spoken.push({ text: l.text, at, who })
    if (isText && voiceProp === false && 'voice' in l) muted.push(l.text)
  })
  flat.do = acts
  if (spoken.length) flat.spoken = spoken
  if (muted.length) flat.muted = muted
  return flat
}

const menuList = (sc) => (Array.isArray(sc.entry?.flow) ? sc.entry.flow : Array.isArray(sc.initial) ? sc.initial : [])
const hasMenu = (sc) => [...menuList(sc), ...(Array.isArray(sc.initial) ? sc.initial : [])].some((x) => isObj(x) && x.asksOn != null)

/** 把送出的話掛回 cast、可互動場景補試玩選單、課程頁填提示詞。out、scenes 是呼叫端的淺拷貝,不改到輸入 */
export function finishLines(out, scenes, low) {
  for (const sc of scenes) {
    const keys = low.scene[sc.id]
    if (!keys?.length || sc.interact !== true || hasMenu(sc)) continue
    const list = [...menuList(sc), { asksOn: keys, on: low.actor[sc.id] }]
    if (Array.isArray(sc.entry?.flow)) sc.entry = { ...sc.entry, flow: list }
    else sc.initial = list
  }
  delete out.speakers
  if (Object.keys(low.asks).length) {
    if (!isObj(out.cast)) throw new Error('有送出的台詞,但腳本沒有 cast')
    const cast = { ...out.cast }
    for (const [actor, asks] of Object.entries(low.asks)) {
      const entry = cast[actor]
      if (!isObj(entry)) throw new Error(`台詞的接收者「${actor}」不在 cast 裡`)
      const old = entry.props?.asks ?? {}
      for (const k of Object.keys(asks)) if (k in old) throw new Error(`代號「${k}」同時寫在場景台詞和 cast.${actor}.props.asks`)
      cast[actor] = { ...entry, props: { ...entry.props, asks: { ...old, ...asks } } }
    }
    out.cast = cast
  }
  if (Array.isArray(out.page?.stages)) {
    const stages = out.page.stages.map((st) => st?.promptsFrom ? { ...st, prompts: (low.scene[st.promptsFrom] ?? []).map((k) => low.asks[low.actor[st.promptsFrom]][k].prompt) } : st)
    out.page = { ...out.page, stages }
  }
}
