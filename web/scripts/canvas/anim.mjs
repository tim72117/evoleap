// anim_*:2D 動畫(web/src/anim)的 MCP 工具。AI 用一般檔案工具改場景 JSON,再用這裡看影格、跑檢查。
// Node 直接載入 .ts(型別剝除);改了 web/src/anim 的程式要重開 MCP,改場景 JSON 不用。
import fs from 'node:fs'
import path from 'node:path'
import { BUILTIN, SETS, MOODS, characterOf, editAction, expandScene, graphSvg, listChannels, describeAction, characterSheetSvg, probeSvg, checkScene, formatIssues, matrixSvg, speedSvg, trailSvg, frameSvg, previewHtml, sheetSvg } from '../../src/anim/index.ts'
import { inspect, OUT, render, REPO, resolveArt } from './art.mjs'
import { png, text } from './rpc.mjs'

const LIBRARY = path.join(REPO, 'web', 'art', 'anim')
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
/** web/art/anim/<kind>/<name>.json;名稱只收英數、底線、連字號 */
function fromLibrary(kind, name) {
  const file = /^[\w-]+$/.test(name) ? path.join(LIBRARY, kind, `${name}.json`) : ''
  return file && fs.existsSync(file) ? readJson(file) : undefined
}
const libraryNames = (kind) => (fs.existsSync(path.join(LIBRARY, kind)) ? fs.readdirSync(path.join(LIBRARY, kind)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [])

/** 場景用到、但不是內建的角色與場景組,從素材庫補進來 */
export function readScene(a) {
  const scene = { ...(a.scene ?? readJson(resolveArt(a.path))) }
  for (const { character } of scene.actors ?? []) {
    const found = !scene.characters?.[character] && !BUILTIN[character] && fromLibrary('characters', character)
    if (found) scene.characters = { ...scene.characters, [character]: found }
  }
  if (typeof scene.set === 'string' && !scene.sets?.[scene.set] && !SETS[scene.set]) {
    const found = fromLibrary('sets', scene.set)
    if (found) scene.sets = { ...scene.sets, [scene.set]: found }
  }
  return scene
}
const findCharacter = (ref) => BUILTIN[ref] ?? fromLibrary('characters', ref) ?? readJson(resolveArt(ref))

/** 有 error 時不渲染,直接回報 */
function checked(a) {
  const scene = readScene(a)
  const issues = checkScene(scene)
  if (issues.some((i) => i.level === 'error')) throw new Error(formatIssues(issues))
  return { scene, report: formatIssues(issues) }
}

/** 內建角色名,或角色 JSON 檔({"parts":[…]}) */
export async function characterSheet(ref) {
  const c = findCharacter(ref)
  if (!Array.isArray(c.parts) || !c.parts.length) throw new Error('角色要有 parts 陣列')
  const name = path.basename(ref, '.json')
  const probe = probeSvg(c)
  const info = await inspect({ markup: probe.svg, layers: '^probe\\d+$' })
  const boxes = Object.fromEntries(info.tree.map((t) => [probe.keys[Number(t.id.slice(5))], t.box]))
  const r = await render({ markup: characterSheetSvg(c, boxes, name), maxSide: 2400, save: false })
  return { ...r, name }
}

export function loadCharacters(refs) {
  const names = refs?.length ? refs : [...Object.keys(BUILTIN), ...libraryNames('characters')]
  return Object.fromEntries(names.map((ref) => [path.basename(ref, '.json'), findCharacter(ref)]))
}

/** 現有的角色、場景組(含具名位置)、色調 */
export function catalog() {
  const sets = { ...SETS, ...Object.fromEntries(libraryNames('sets').map((n) => [n, fromLibrary('sets', n)])) }
  const lines = Object.entries(sets).map(([n, s]) => `- ${n}:位置 ${Object.keys(s.anchors ?? {}).join('、') || '無'}`)
  return `角色:${[...Object.keys(BUILTIN), ...libraryNames('characters')].join('、')}
場景組:
${lines.join('\n')}
色調(mood):${Object.keys(MOODS).join('、')}
自己的角色放 web/art/anim/characters/<名稱>.json、場景組放 web/art/anim/sets/<名稱>.json,場景裡用名稱引用。內建資料在 web/src/anim/data/ 可當範本。
具名位置:角色用 "start":"door" 代替 x/depth,walk 用 "to":"desk";"offset" 是旁邊的 x 偏移。例:{"do":"walk","at":0,"dur":2000,"to":"board","offset":-200}`
}

/** 短的物件寫在一行,場景檔改完仍好讀 */
function compact(v, indent = '') {
  const flat = JSON.stringify(v, null, 1)?.replace(/\n\s*/g, ' ')
  if (v === null || typeof v !== 'object' || flat.length + indent.length <= 140) return flat
  const inner = `${indent}  `
  const items = Array.isArray(v) ? v.map((x) => compact(x, inner)) : Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${compact(x, inner)}`)
  const [open, close] = Array.isArray(v) ? ['[', ']'] : ['{', '}']
  return `${open}\n${items.map((x) => inner + x).join(',\n')}\n${indent}${close}`
}

/**
 * 改場景檔裡一段動作的通道。edit:{op,channel,value,ms,t,v,ease,chain}
 * action:actions[] 索引;省略 = 第一段 curves / keys;'new' = 在 at 新增一段 curves(op 要是 set)
 */
export function editChannels(file, { actor, action, at, ...edit }) {
  const full = resolveArt(file)
  const raw = readJson(full)
  const a = raw.actors.find((x) => x.id === (actor ?? raw.actors[0].id))
  if (!a) throw new Error(`沒有角色「${actor}」(有:${raw.actors.map((x) => x.id).join('、')})`)
  a.actions ??= []
  let index = action === undefined ? a.actions.findIndex((q) => q.do === 'curves' || q.do === 'keys') : Number(action)
  if (action === 'new') index = a.actions.push({ do: 'curves', at: Number(at ?? 0), channels: {} }) - 1
  if (!a.actions[index]) throw new Error(`${a.id} 沒有這段動作;actions:${a.actions.map((q, i) => `${i}:${q.do}`).join(' ') || '無'}。要新增用 action=new`)
  const character = characterOf(readScene({ scene: raw }), a)
  const r = editAction(character, a.actions[index], edit)
  a.actions[index] = r.action
  const issues = checkScene(readScene({ scene: raw }))
  if (issues.some((i) => i.level === 'error')) throw new Error(`沒有寫入:\n${formatIssues(issues)}`)
  fs.writeFileSync(full, `${compact(raw)}\n`)
  return `${r.note};已寫入 ${full}\n${a.id} actions[${index}] curves @${r.action.at}ms\n${describeAction(character, r.action)}\n自動檢查:\n${formatIssues(issues)}`
}

export function channelList(scene, actor) {
  const expanded = readScene({ scene })
  const errors = expandScene(expanded).errors
  if (errors.length) throw new Error(errors.join('\n'))
  return listChannels(expanded, actor)
}

export function writePreview(scene, name, options) {
  fs.mkdirSync(OUT, { recursive: true })
  const file = path.join(OUT, `${name}.preview.html`)
  fs.writeFileSync(file, previewHtml(scene, options))
  return file
}

export function guide() {
  const parts = BUILTIN.dot.parts.map((p) => `${p.id}${p.parent ? `(父 ${p.parent})` : ''}${p.variants ? ` 替換件:${Object.keys(p.variants).join('/')}` : ''}`)
  return `場景是一個 JSON 檔(範例 web/art/anim/demo.json)。舞台 1920×1080,地面 y=900,時間單位毫秒。
{"duration":6000,"ground":900,"background":"<SVG 片段,可省>","characters":{"名稱":{"parts":[…]}},"actors":[{"id":"a","character":"dot","x":300,"facing":"right","scale":1,"actions":[…]}]}
動作(at 開始、dur 長度):
- {"do":"walk","at":0,"dur":2800,"toX":860}  自動邁步、不滑步、轉向;每 90px 一步,一步 300–500ms 最自然
- {"do":"wave","at":0,"dur":1600,"hand":"front"}
- {"do":"talk","at":0,"dur":1400}  嘴型與點頭
- {"do":"jump","at":0,"dur":900,"height":140,"toX":900}  蓄力、拉長、落地壓扁;height、toX 可省
- {"do":"surprise"|"angry"|"sad"|"shrug","at":0,"dur":1200}  表情+手勢+漫畫符號
- ease 另有 back(衝過頭)、elastic、bounce、cut(鏡頭直接切);camera 關鍵影格可加 "shake":14
- "lively":false 關掉預備收尾、擠壓拉伸、次要動作與漫畫效果(預設開);部件加 "sway":1 會慢半拍甩動
- 調節奏用 anim_trail(殘影與弧線)、anim_speed(速度曲線:太平 = 沒節奏,尖刺 = 跳動)
- {"do":"reach","at":0,"dur":1600,"hand":"front","target":[990,640]}  手伸到舞台座標(IK)
- {"do":"keys","at":0,"keys":[{"t":300,"ease":"inOut","pose":{"arm_front":{"rot":-90},"mouth":{"variant":"wide"}}}]}  自訂姿勢;t 相對 at,做完停住
角度是度、順時針為正;朝右時手腳往前是負值。待機的呼吸與眨眼自動有。
遠近:
- 角色與景物有 depth(0 = 表演面,越大越遠,負值在前面,最小 -500);大小、腳底高度、遮擋、淡化自動算。x 是該深度平面上的位置,越遠的東西 x 越往畫面中央收。
- walk 可給 toDepth(往遠處或走向鏡頭),例:{"do":"walk","at":0,"dur":3000,"toX":900,"toDepth":600}
- "set":"park" 場景組(天空、雲、遠山、樹林、樹、長椅、前景草叢);"props":[{"id","x","depth","svg"}] 另加景物(svg 以底部中心為原點)。
- 視差:鏡頭移動時遠近層速度不同。"camera":[{"at":0,"follow":"a"}] 讓鏡頭跟著角色走;前景多放幾件景物(depth 負值)立體感最明顯。
- 循環捲動:props 與場景組 layers 寫 "repeat": 寬度,就左右無限重複。
- "camera":[{"at":0,"x":960},{"at":4000,"x":1300,"zoom":1.2}]  x/y 是鏡頭中心(原位 960,540),遠的層移得少。
- reach 的 target 是角色那個深度平面的座標。
佈景物件(很多份、會自己動的景物;寫在場景或場景組):
- "objects":{"tree":{"svg":"…","width":300,"motion":[{"do":"sway","angle":2}]}},"scatter":[{"object":"tree","every":600,"depth":[200,900],"scale":[0.8,1.2]}]
- 動法可組合:drift{speed px/秒或[小,大]}、sway{angle,period}、bob{amp,period}、fall{speed,wobble,spin}
- 規則:object(名稱或陣列)、count 或 every(擇一)、x:[左,右](every 不寫 x = 無限鋪)、depth、scale、jitter 0–1、seed、flip
- 沒寫 y = 地面物件(svg 原點在腳底);寫 y:[上,下] = 空中物件(原點在中心,x/y 是鏡頭原位時的畫面座標);落葉寫 y:[400,"ground"]
- 範例 web/art/anim/scenery.json。objects 名稱或參數寫錯 anim_check 會指出
內建角色:dot(小孩)、gan(高瘦大人)。所有動作兩者通用;自訂角色用 roles 把身體位置對到部件名:
pelvis chest head armNear forearmNear handNear armFar forearmFar handFar thighNear shinNear footNear thighFar shinFar footFar eyes mouth brows(後三個可缺)。
眼嘴眉替換件用標準名:eyes open/closed/happy/wide,mouth smile/closed/open/wide/frown,brows none/up/angry/sad;不同名用 expressions 覆蓋。
motion:{stride,bounce} 調個性。改完角色用 anim_matrix 看所有動作。keys 的 pose 可用身體位置名。
dot(原創圓頭小孩,腳底在原點,高約 480px)的部件:
${parts.join('\n')}
自訂角色:parts 每項 {id,parent?,at:[相對父支點],z,svg | variants,tip?};要能用 walk/wave/reach,id 要沿用 dot 的命名。
各部位獨立曲線(需要先後順序、預備、衝過頭時用):
- {"do":"curves","at":0,"channels":{"armNear.rot":{"keys":[{"t":250,"v":20},{"t":650,"v":-115,"ease":"overshoot"}]},"forearmNear.rot":{"delay":80,"keys":[…]},"head.rot":{"add":true,"keys":[…]},"root.y":{"keys":[…]}}}
- 通道名 =「部件或身體位置.屬性」(rot x y sx sy variant),或整個角色位移 root.x / root.y(舞台 px,y 向下為正)
- t 相對 at + delay;第一格 t>0 時從原本姿勢緩動過去;做完停在最後一格(要回原位就自己寫回去)
- ease:同上,另有 anticipate(先反向蓄力)、overshoot(衝過頭)、anticipateOvershoot、[x1,y1,x2,y2](cubic-bezier)
- add:true 疊加在走路、揮手等其他動作上(sx/sy 相乘);不寫是取代
- 工具:anim_channels(文字攝影表)、anim_graph(曲線圖+攝影表;channels 可看走路揮手等內建動作)、anim_channel_edit(改通道、stagger 錯開鏈條、keys 轉 curves)
- 檢查的 [hint]「同時開始、同時停」= 僵硬,用 stagger 讓肩→肘→腕→髮依序晚 60–120ms
流程:改 JSON → anim_check → anim_sheet(看整段)→ anim_sheet 加 from/to/focus 放大看某段動作 → anim_preview 給人看。`
}

const scene = { path: { type: 'string', description: '場景 JSON(絕對路徑、或相對 repo / web/ / web/art/)' }, scene: { type: 'object', description: '直接給場景內容(不存檔時)' } }
const note = (s) => text(`自動檢查:\n${s}`)

export const animTools = [
  {
    name: 'anim_character',
    description: '角色設定圖:全身(左右向、剪影、縮小)、眼嘴手等替換件特寫、部件拆解與支點。改角色前後都看一次。',
    inputSchema: { type: 'object', properties: { character: { type: 'string', description: '內建角色名(dot)或角色 JSON 檔路徑' } }, required: ['character'] },
    async run(a) {
      const r = await characterSheet(a.character)
      return [png(r.png)]
    },
  },
  { name: 'anim_guide', description: '2D 動畫的場景格式、動作清單、角色部件。做動畫前先讀。', inputSchema: { type: 'object', properties: {} }, async run() { return [text(`${guide()}\n\n${catalog()}`)] } },
  { name: 'anim_check', description: '檢查動畫場景:格式錯誤、出框、穿地、動作跳動、手搆不到、角色重疊。', inputSchema: { type: 'object', properties: scene }, async run(a) { return [note(formatIssues(checkScene(readScene(a))))] } },
  {
    name: 'anim_sheet',
    description: '把一段動畫的連續影格拼成一張圖(每格標時間)並附自動檢查。focus 給角色 id 可裁到該角色看動作細節。',
    inputSchema: { type: 'object', properties: { ...scene, from: { type: 'number' }, to: { type: 'number' }, count: { type: 'number', description: '格數,2–48,預設 12' }, cols: { type: 'number' }, focus: { type: 'string' } } },
    async run(a) {
      const c = checked(a)
      const r = await render({ markup: sheetSvg(c.scene, a), maxSide: 1900, save: false })
      return [png(r.png), note(c.report)]
    },
  },
  {
    name: 'anim_frame',
    description: '畫某一毫秒的完整畫面。',
    inputSchema: { type: 'object', properties: { ...scene, ms: { type: 'number' } }, required: ['ms'] },
    async run(a) {
      const r = await render({ markup: frameSvg(checked(a).scene, a.ms), maxSide: 1600, save: false })
      return [png(r.png)]
    },
  },
  {
    name: 'anim_channels',
    description: '文字版攝影表:每段 curves / keys 的每個通道,延遲、實際在動的時間、關鍵影格與緩動。',
    inputSchema: { type: 'object', properties: { ...scene, actor: { type: 'string' } } },
    async run(a) {
      const c = checked(a)
      return [text(channelList(c.scene, a.actor)), note(c.report)]
    },
  },
  {
    name: 'anim_graph',
    description: '動作曲線圖 + 攝影表:每個通道一條曲線(橫軸時間,實線值、虛線速度、菱形關鍵影格)。調先後順序與緩動時看這張。',
    inputSchema: { type: 'object', properties: { ...scene, actor: { type: 'string' }, action: { type: 'number', description: 'actions[] 索引;省略 = 全部 curves / keys' }, channels: { type: 'array', items: { type: 'string' }, description: '例 ["armNear.rot","root.y"];內建動作要自己指定' }, from: { type: 'number' }, to: { type: 'number' }, speed: { type: 'boolean' } } },
    async run(a) {
      const c = checked(a)
      const r = await render({ markup: graphSvg(c.scene, a), maxSide: 2000, save: false })
      return [png(r.png), note(c.report)]
    },
  },
  {
    name: 'anim_channel_edit',
    description: '改場景檔的曲線通道。op:set(整條,value={keys,delay?,add?})、delete、delay(ms)、key(t、v、ease;v=null 刪除)、stagger(chain、ms)、convert(keys → curves)。',
    inputSchema: {
      type: 'object',
      properties: {
        path: scene.path,
        actor: { type: 'string' },
        action: { type: ['number', 'string'], description: 'actions[] 索引;省略 = 第一段 curves / keys;"new" = 新增' },
        at: { type: 'number', description: 'action="new" 時的開始時間' },
        op: { type: 'string', enum: ['set', 'delete', 'delay', 'key', 'stagger', 'convert'] },
        channel: { type: 'string' },
        value: { type: 'object' },
        ms: { type: 'number' },
        t: { type: 'number' },
        v: { type: ['number', 'string', 'null'] },
        ease: { description: '緩動名稱或 [x1,y1,x2,y2]' },
        chain: { type: 'array', items: { type: 'string' }, description: '例 ["armNear","forearmNear","handNear","tuft"]' },
      },
      required: ['path', 'op'],
    },
    async run({ path: file, ...a }) {
      return [text(editChannels(file, a))]
    },
  },
  ...[['anim_trail', trailSvg, '殘影圖:一個角色多個時間點疊在一起,附頭、手、臀的移動軌跡。'], ['anim_speed', speedSvg, '速度曲線:頭、手、臀隨時間的速度,用來看節奏。']].map(([name, draw, description]) => ({
    name,
    description,
    inputSchema: { type: 'object', properties: { ...scene, actor: { type: 'string' }, from: { type: 'number' }, to: { type: 'number' }, count: { type: 'number' } } },
    async run(a) {
      const r = await render({ markup: draw(checked(a).scene, a), maxSide: 1600, save: false })
      return [png(r.png)]
    },
  })),
  {
    name: 'anim_matrix',
    description: '相容性總表:每個角色 × 每個動作各一格,檢查新角色套上既有動作有沒有壞掉。',
    inputSchema: { type: 'object', properties: { characters: { type: 'array', items: { type: 'string' }, description: '內建角色名或角色 JSON 檔;省略 = 全部內建' } } },
    async run(a) {
      const r = await render({ markup: matrixSvg(loadCharacters(a.characters)), maxSide: 2400, save: false })
      return [png(r.png)]
    },
  },
  {
    name: 'anim_preview',
    description: '輸出會自動播放的單一 HTML 檔給人看,回傳檔案路徑。',
    inputSchema: { type: 'object', properties: scene },
    async run(a) {
      return [text(writePreview(checked(a).scene, a.path ? path.basename(a.path, '.json') : 'scene'))]
    },
  },
]
