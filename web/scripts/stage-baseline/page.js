// page.js — stage-baseline.mjs 在瀏覽器裡執行的部分(經 Vite dev server 載入,畫面程式就是目前的原始碼)。
// 載入腳本走播放器同一條路(loadScript → flattenDemos → createStage),flat 的掛法同 src/record/RecordPage.tsx。
/* eslint-disable */
import '../../src/site/global.css'
import '../../src/live/shell.css'
import '../../src/record/registerActors'
import '../../src/studio/fable/registerActors'
import { usesFlatStage, watchSafeArea } from '../../src/live/flatStage'
import { loadScript, loadVoice } from '../../src/live/scripts'
import { mountShell } from '../../src/live/shell'
import { createStage } from '../../src/live/stage'
import { flattenDemos } from '../../src/studio/interactive/demoTimeline'
import { momentsOf } from '../../src/studio/interactive/scene'

const STAGE_VERBS = ['card', 'callout', 'show', 'hide', 'move', 'checkpoint', 'wait', 'parts', 'layout', 'spotlight']
const SIZES = { landscape: { w: 1920, h: 1080 }, portrait: { w: 1080, h: 1920 } }

const style = document.createElement('style')
style.textContent = `html,body{margin:0;padding:0;background:#000;overflow:hidden}
#sb{position:fixed;inset:0;overflow:hidden}
#sb .host{position:absolute;inset:0}
#sb.fs-root .vp{position:absolute;inset:0;width:100%;aspect-ratio:auto}
*,*::before,*::after{will-change:auto!important;transition:none!important}
#sb .vp-ui,#sb .vp-caption,#sb .vp-big,#sb .vp-hit,#sb .vp-seekfx,#sb .vp-hint,#sb .vp-stop{display:none!important}`
document.head.appendChild(style)

let stage = null
let lastMs = 0

/** 時間點:開頭、各章節、每種舞台動詞第一次出現的中段、步驟 25/50/75% 處、結尾前 */
function planTimes() {
  const end = Math.max(0, stage.duration - 1)
  const marks = [{ at: 0, label: 'start' }, { at: end, label: 'end' }]
  const ch = stage.chapters
  const n = Math.min(6, ch.length)
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : Math.round((i * (ch.length - 1)) / (n - 1))
    marks.push({ at: ch[k].at + 800, label: `chapter#${k + 1}` })
  }
  const steps = stage.steps
  for (const verb of STAGE_VERBS) {
    const x = steps.find((s) => s.kind === verb)
    if (x) marks.push({ at: x.start + x.dur / 2, label: `verb:${verb}` })
  }
  for (const q of [0.25, 0.5, 0.75]) {
    const x = steps[Math.floor(steps.length * q)]
    if (x) marks.push({ at: x.start + x.dur, label: `step${q * 100}%` })
  }
  const out = []
  for (const m of marks.map((m) => ({ ...m, at: Math.round(Math.min(Math.max(0, m.at), end)) })).sort((a, b) => a.at - b.at)) {
    const last = out.at(-1)
    if (last && m.at - last.at < 80) last.label += `+${m.label}`
    else out.push(m)
  }
  return out
}

/** layout:flat-desktop / flat-mobile / landscape / portrait;不給就只回報腳本用哪種舞台 */
async function load(path, layout) {
  const [data, voice] = await Promise.all([loadScript(path), loadVoice(path).catch(() => null)])
  await document.fonts.ready
  const hasDemo = data.steps.some((x) => Array.isArray(x.demo))
  const script = hasDemo ? flattenDemos(data, momentsOf(data), voice?.durations) : data
  const flat = layout.startsWith('flat')
  const aspect = layout === 'portrait' ? 'portrait' : 'landscape'
  const root = document.createElement('div')
  root.id = 'sb'
  const host = document.createElement('div')
  host.className = 'host'
  root.appendChild(host)
  document.body.appendChild(root)
  if (flat) {
    root.classList.add('fs-root')
    const stageEl = document.createElement('div')
    stage = createStage(stageEl, { aspect })
    mountShell(host, { stage: stageEl, title: '', layout: 'capsule', flat: true, aspect, globalKeys: false })
    const safe = host.querySelector('.vp-stage')
    safe.classList.add('fs-safe')
    safe.dataset.fsSafe = ''
    watchSafeArea(host, safe, () => stage.renderAt(lastMs))
  } else {
    const { w, h } = SIZES[aspect]
    Object.assign(host.style, { inset: 'auto', left: '0', top: '0', width: `${w}px`, height: `${h}px` })
    stage = createStage(host, { aspect })
  }
  await stage.load(script, { voice: voice?.durations, levels: voice?.levels, aspect })
  stage.renderAt(0)
  return {
    duration: stage.duration,
    steps: stage.steps.map((s) => `${s.kind}@${s.actor ?? ''} ${Math.round(s.start)}+${Math.round(s.dur)}`),
    chapters: stage.chapters,
    captions: stage.captions,
    times: planTimes(),
  }
}

async function assets() {
  await document.fonts.ready
  const imgs = [...document.images].map((i) => (i.complete ? i.decode().catch(() => {}) : new Promise((r) => ((i.onload = r), (i.onerror = r)))))
  await Promise.all(imgs)
}

// ---------- DOM 正規化 ----------
const clean = (s) =>
  String(s)
    .replace(/(\d+\.\d{3})\d+/g, '$1')
    .replace(/blob:[^"') ]+/g, 'blob:*')
    .replace(/([?&])(t|v)=[0-9a-f]+/g, '$1$2=*')

function serialize(node, depth, out) {
  const pad = ' '.repeat(Math.min(depth, 60))
  if (node.nodeType === 3) {
    const t = node.textContent.replace(/\s+/g, ' ').trim()
    if (t) out.push(`${pad}"${clean(t)}"`)
    return
  }
  if (node.nodeType !== 1) return
  const tag = node.tagName.toLowerCase()
  if (tag === 'script') return
  const attrs = [...node.attributes].map((a) => `${a.name}="${clean(a.value).replace(/\n/g, '\\n')}"`).sort()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') attrs.push(`.value="${clean(node.value)}"`, `.checked="${!!node.checked}"`)
  if (node.scrollTop || node.scrollLeft) attrs.push(`.scroll="${Math.round(node.scrollLeft)},${Math.round(node.scrollTop)}"`)
  out.push(`${pad}<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>`)
  if (node.shadowRoot) for (const c of node.shadowRoot.childNodes) serialize(c, depth + 1, out)
  if (tag === 'iframe') {
    try {
      const body = node.contentDocument?.body
      if (body) serialize(body, depth + 1, out)
    } catch {}
  }
  for (const c of node.childNodes) serialize(c, depth + 1, out)
}

window.__sb = {
  state: null,
  /** 不等結果:時鐘由 node 端推進,完成後看 state */
  start(path, layout) {
    this.state = null
    load(path, layout).then(
      (info) => (this.state = { info }),
      (e) => (this.state = { error: String(e?.message ?? e) }),
    )
  },
  async flatness(path) {
    return usesFlatStage(await loadScript(path))
  },
  render(ms) {
    lastMs = ms
    stage.renderAt(ms)
  },
  assets,
  /** 有畫出來卻還沒設繪圖大小的 WebGL 畫布 */
  blankCanvas: () => [...document.querySelectorAll('#sb canvas[class$="-gl"]')].some((c) => !c.hasAttribute('width') && c.getClientRects().length > 0),
  dom() {
    const out = []
    serialize(document.getElementById('sb'), 0, out)
    return out.join('\n')
  },
}
