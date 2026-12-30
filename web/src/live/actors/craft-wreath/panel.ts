// 花圈手作的右側面板與工具列(純函式,回傳 HTML 字串)
import { kit } from '../../kit'
import { DECO_KINDS, LEAF_KINDS, LEAVES, outline, points, type DecoKind, type ItemKind } from './clay'
import { CLAYS, CORDS, CUTS, GREENS, ITEM_NAMES, LENGTHS, makeList, MIN_WIDTH, pressSteps, ringWidth, shapeOf, shownPieces, working, type Layer, type State } from './model'

export const STEPS = ['結構', '底圈', '葉片', '裝飾', '組裝', '完成'] as const
export const LAYER_NAMES: Record<Layer, string> = { plate: '紙盤底圈', leaves: '黏土葉片', deco: '黏土裝飾', bow: '蝴蝶結' }
const LAYER_TEXT: Record<Layer, string> = {
  plate: '紙盤剪成一個圈,是整個花圈的骨架。背面打兩個洞,綁著一條掛繩。',
  leaves: '底層用深綠鋪滿一圈,上層用淺綠補空隙。一片壓著一片、朝同一個方向,看起來才豐厚。',
  deco: '松果、鈴鐺放在一起,星星和紅果散開。紅果三顆一組,疏密不要一樣。',
  bow: '整個花圈的主角,所以最後才放。用緞帶折,中間用線綁緊,再包一小段緞帶。',
}
const LEAF_NAMES = { holly: '冬青', point: '尖葉', slim: '細長', round: '圓葉' } as const
const FORM_TEXT = {
  ball: ['1 搓圓', '捏一塊綠色黏土,在手心搓成球。'],
  drop: ['2 搓水滴', '兩隻手掌靠攏,只搓一邊,搓成水滴。'],
  flat: ['3 壓扁', '放在桌上用手掌壓扁,厚度留 3 到 4 公釐。'],
  tip: ['4 捏尖', '兩頭用指尖捏尖。直接拉畫面上的邊緣,做出自己的形狀。'],
  vein: ['5 劃葉脈', '牙籤輕輕劃出中間一條,再往兩邊斜斜劃。'],
} as const
const HOW: Record<DecoKind, string> = {
  berry: '搓三顆一樣大的球,靠在一起成一組。每顆用牙籤壓一個小叉叉。',
  star: '搓球壓扁,捏出五個尖角。手指沿著尖角兩側壓一下,就有立體的稜線。',
  cone: '先搓一個蛋形。小鱗片搓成水滴壓扁,從下往上一圈一圈疊。',
  bell: '搓成水滴,底部往外推開。牙籤壓出一圈線,再黏一顆小球當鈴舌。',
  bow: '剪一條緞帶當尾巴,另一條左右各折一個圈。中間用線綁緊,再包一小段緞帶把線蓋住。沒有緞帶,就用黏土長條。',
}
const CUT_TEXT = {
  flip: ['翻到背面', '在背面畫線,正面才不會留下鉛筆痕。'],
  draw: ['畫內圈', '把碗倒扣在正中間當模板,鉛筆沿著碗邊畫一圈。'],
  poke: ['中心戳洞', '這一步請大人幫忙:中心戳一個洞,往外剪到線。'],
  cut: ['沿線剪下', '沿著線把中間剪下來。拉畫面上的圓點,可以改圈的大小。'],
  punch: ['打兩個洞', '請大人在背面上方打兩個洞:離外緣 2 公分,相隔 3 公分。'],
  tie: ['綁上掛繩', '毛線穿過兩個洞,兩頭拉齊,打一個死結。葉子貼滿以後就不好打洞了,所以現在先綁。'],
} as const

export function buttons(st: State, live: boolean) {
  /** 一顆按鈕:現在做不到的變淡 */
  const btn = (name: string, html: string, o: { on?: boolean; cls?: string; label?: string; always?: boolean } = {}): string => {
    const off = !o.on && !o.always && !pressSteps(st, name)
    const cls = `wr-btn ${o.cls ?? ''}${o.on ? ' is-on' : ''}${off ? ' is-off' : ''}`
    const aria = `${o.label ? ` aria-label="${o.label}"` : ''}`
    return live ? `<button type="button" class="${cls}" data-t="${name}"${aria}${o.on === undefined ? '' : ` aria-pressed="${o.on}"`}${off ? ' aria-disabled="true"' : ''}>${html}</button>` : `<div class="${cls}" data-t="${name}">${html}</div>`
  }
  const row = (n: number, html: string): string => `<div class="wr-row" style="--n:${n}">${html}</div>`
  const swatches = (list: readonly (readonly [string, string])[], now: string, name: string): string =>
    row(list.length > 6 ? Math.ceil(list.length / 2) : list.length, list.map(([hex, label]) => btn(`${name}:${hex}`, `<i style="background:${hex}"></i>`, { cls: 'wr-swatch', on: hex === now, label })).join(''))
  return { btn, row, swatches }
}
/** 按鈕上的小圖 */
function icon(st: State, kind: ItemKind, r = shapeOf(st.design, kind), color = kind === 'leaf' ? st.design.leaf.color : st.design.decos[kind].color): string {
  const one = `<path d="${outline(points(r, kind === 'berry' ? 0.5 : 1))}"/>`
  const body = kind === 'berry' ? [[0, -115], [104, 66], [-104, 66]].map(([x, y]) => `<g transform="translate(${x} ${y})">${one}</g>`).join('') : one
  return `<svg viewBox="-370 -370 740 740" aria-hidden="true"><g fill="${color}" stroke="rgba(20,30,20,.35)" stroke-width="12">${body}</g></svg>`
}
const safe = (text: string): string => `<p class="wr-safe">${text}</p>`

export function tabsHtml(st: State, live: boolean): string {
  const { btn } = buttons(st, live)
  return `${STEPS.map((s, i) => btn(`go:${i + 1}`, `<b>${i + 1}</b><span>${s}</span>`, { on: st.step === i + 1, cls: 'wr-tab' })).join('')}<span class="wr-gap"></span>${btn('undo', '復原')}${btn('redo', '重做')}`
}

export function toolsHtml(st: State, live: boolean, tall = false): string {
  const { btn } = buttons(st, live)
  // 轉過視角才出現
  const home = st.eye ? btn('home', '轉回正面') : ''
  if (st.step === 1) return btn('boom', st.boom ? '合起來' : '拆開看', { cls: 'is-main' }) + home
  if (st.step === 2) return `${btn('edge:round', '圓邊', { on: st.design.ring.edge === 'round' })}${btn('edge:wave', '波浪邊', { on: st.design.ring.edge === 'wave' })}${home}`
  if (st.step === 3 || st.step === 4) return `${btn('finger:tip', '指尖捏', { on: st.finger === 'tip' })}${btn('finger:palm', '手掌推', { on: st.finger === 'palm' })}${btn('soften', '抹圓一點')}${btn('remake', '重新捏')}${home}`
  if (st.step === 5) {
    // 刷膠、全部上膠固定在工作台下面。直式時材料也放這裡(不在會捲動的面板裡),往上拖就到花圈
    const glue = btn('brush', '用手指刷膠', { on: st.brush }) + btn('glue:all', '全部上膠')
    return tall ? `<div class="wr-row wr-shelf" style="--n:6">${trays(st, live)}</div>${glue}` : glue + heldHtml(st, live) + home
  }
  return btn('hang', st.hung ? '拿下來' : '掛起來', { cls: 'is-main' }) + btn('list', st.list ? '回到佈置' : '製作清單', { on: st.list }) + home
}

const trays = (st: State, live: boolean): string => (['leaf', ...DECO_KINDS] as ItemKind[]).map((k) => buttons(st, live).btn(`put:${k}`, `${icon(st, k)}<span>${ITEM_NAMES[k]}</span>`, { cls: 'wr-pick wr-tray' })).join('')
/** 手上拿著的那一個可以做什麼;沒拿東西時是提示 */
function heldHtml(st: State, live: boolean): string {
  const { btn } = buttons(st, live)
  const p = st.design.pieces.find((x) => x.id === st.held)
  if (!p) return `<span class="wr-tip">${st.brush ? '手指劃過去,經過的都會上膠' : st.design.pieces.length ? '點花圈上的東西,可以轉、可以搬' : '把葉子拖到圈上'}</span>`
  return p.glued ? `<span class="wr-tip">${ITEM_NAMES[p.kind]}黏住了</span>${btn('unglue:held', '擦掉膠')}${btn('remove', '拿掉')}` : `${btn('turn:-15', '左轉', { cls: 'wr-more' })}${btn('turn:15', '右轉', { cls: 'wr-more' })}${btn('front', '移到上面')}${btn('glue:held', '黏這個', { cls: 'is-main' })}${btn('remove', '拿掉')}`
}

export function panelHtml(st: State, live: boolean, tall = false): string {
  const { btn, row, swatches } = buttons(st, live)
  const d = st.design
  const head = (t: string, p: string): string => `<h3>${t}</h3><p>${p}</p>`
  if (st.step === 1) {
    const layers = row(2, (Object.keys(LAYER_NAMES) as Layer[]).map((k, i) => btn(`layer:${k}`, `<b>${i + 1}</b>${LAYER_NAMES[k]}`, { on: st.peek === k, cls: 'wr-layer' })).join(''))
    if (st.peek) return `${head(LAYER_NAMES[st.peek], LAYER_TEXT[st.peek])}${layers}`
    const stuff = [['紙盤', '直徑約 23 公分'], ['超輕黏土', '綠紅黃金白咖啡'], ['白膠', '少量就夠'], ['緞帶', '做蝴蝶結'], ['毛線', '做掛繩,約 30 公分'], ['碗', '碗口約 13 公分'], ['鉛筆、尺', '畫圓、量寬度'], ['牙籤', '劃葉脈'], ['剪刀', '請大人幫忙'], ['打洞器', '請大人幫忙']]
    return `${head('花圈有四層', '由下往上:紙盤、葉片、裝飾、蝴蝶結。點一層看它的作用。')}${layers}<h4>準備材料</h4><dl class="wr-stuff">${stuff.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
  }
  if (st.step === 2) {
    const w = ringWidth(d.ring)
    const c = d.cord
    const next = CUTS[CUTS.indexOf(st.cut) + 1]
    return `${head(CUT_TEXT[st.cut][0], CUT_TEXT[st.cut][1])}${row(2, CUTS.map((c, i) => btn(`cut:${c}`, `<b>${i + 1}</b>${CUT_TEXT[c][0]}`, { on: st.cut === c, cls: `wr-layer${c === next ? ' is-next' : ''}` })).join(''))}
<div class="wr-size"><span>最窄的地方</span><strong>${w.toFixed(1)} 公分</strong><em>${w < MIN_WIDTH + 0.06 ? `至少要留 ${MIN_WIDTH} 公分,不能再窄了` : '夠寬,貼得住葉子'}</em></div>
${d.ring.edge === 'wave' ? `<h4>波浪數量</h4>${row(3, [8, 12, 16].map((n) => btn(`waves:${n}`, `${n} 個`, { on: d.ring.waves === n })).join(''))}` : ''}${st.cut === 'tie' ? `<h4>掛繩</h4>${row(2, btn('yarn:yarn', '毛線', { on: c.type === 'yarn' }) + btn('yarn:ribbon', '緞帶', { on: c.type === 'ribbon' }))}${swatches(CORDS, c.color, 'cord')}${row(3, LENGTHS.map(([n, t]) => btn(`length:${n}`, `${t}繩`, { on: c.length === n })).join(''))}` : ''}${safe('剪刀和打洞器請大人幫忙。戳洞時紙盤放在桌上,手不要擋在前面。')}`
  }
  if (st.step === 3) {
    return `${head(FORM_TEXT[st.form][0].slice(2), FORM_TEXT[st.form][1])}${row(3, (Object.keys(FORM_TEXT) as (keyof typeof FORM_TEXT)[]).map((k) => btn(`form:${k}`, FORM_TEXT[k][0], { on: st.form === k })).join(''))}
${row(4, LEAF_KINDS.map((k) => btn(`leaf:${k}`, `${icon(st, 'leaf', LEAVES[k])}<span>${LEAF_NAMES[k]}</span>`, { on: d.leaf.kind === k, cls: 'wr-pick' })).join(''))}
<h4>葉脈與顏色</h4>${row(3, [0, 3, 5].map((n) => btn(`veins:${n}`, n ? `${n} 對` : '只有中脈', { on: d.leaf.veins === n })).join(''))}${row(2, btn('tint:color', '底層的綠', { on: st.tint === 'color' }) + btn('tint:color2', '上層的綠', { on: st.tint === 'color2' }))}${swatches(GREENS, d.leaf[st.tint], 'paint')}`
  }
  if (st.step === 4) {
    const k = working(st) as DecoKind
    return `${head(ITEM_NAMES[k], HOW[k])}${row(3, DECO_KINDS.map((x) => btn(`pick:${x}`, `${icon(st, x)}<span>${ITEM_NAMES[x]}</span>`, { on: st.pick === x, cls: 'wr-pick' })).join(''))}<h4>黏土顏色</h4>${swatches(CLAYS, d.decos[k].color, 'paint')}${safe('黏土小零件不可以放進嘴裡。')}`
  }
  if (st.step === 5) {
    const glued = d.pieces.filter((p) => p.glued).length
    return `${tall ? `<div class="wr-held">${heldHtml(st, live)}</div>` : head('先葉子,後裝飾', '葉子朝同一個方向,一片壓一片。大件先定位,滿意了再上膠。') + row(3, trays(st, live))}
${row(tall ? 2 : 1, btn('arrange:leaves', '幫我補滿葉子') + btn('arrange:deco', '幫我補齊裝飾'))}<h4>白膠 <small>${glued} / ${d.pieces.length} 黏好了</small></h4>${row(2, btn('unglue:all', '擦掉全部') + btn('clear', '全部拿下來'))}${safe('白膠點一小點就好。平放晾乾大約 1 到 3 天,輕輕按最厚的裝飾,不軟也不涼才算乾透。')}`
  }
  if (st.list) return `<h3>製作清單</h3><p>照你現在的設計算出來的,邊做邊對。</p><dl class="wr-list">${makeList(d).map((x) => `<div><dt>${kit.esc(x.name)}</dt><dd>${kit.esc(x.text)}</dd></div>`).join('')}</dl>`
  const shown = shownPieces(d)
  const note = [d.pieces.length && shown !== d.pieces ? '還沒排滿的地方,先用示範的排法補上。' : '', d.pieces.some((p) => !p.glued) ? '還有東西沒上膠,掛之前先回到組裝黏好。' : ''].join('')
  return `${head(st.hung ? '你的花圈完成了' : '先檢查,再掛起來', `${st.hung ? '退後一步看看,左右有沒有平衡。' : '乾透以後,輕輕拉一拉掛繩:結沒有鬆、洞口沒有裂開,再請大人掛起來。'}${note}`)}${st.hung ? '' : row(1, btn('tug', '拉一拉掛繩'))}<h4>掛在哪裡</h4>${row(3, ([['door', '木門'], ['wall', '白牆'], ['night', '雪夜窗']] as const).map(([k, t]) => btn(`place:${k}`, t, { on: st.place === k })).join(''))}${row(1, btn('lights', st.lights ? '關掉燈串' : '點亮燈串', { on: st.lights }))}${safe('放在乾燥、遠離火源的地方。燈串用電池式、不會燙的那種。')}`
}
