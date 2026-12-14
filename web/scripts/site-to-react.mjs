// site-to-react.mjs — 把 content/live/<課程>/site/<版本>/index.html 轉成 React 元件 index.tsx(styles.css、script.js 原樣保留),
// 再做靜態比對:把元件在 Node 裡轉回 HTML,和原本 index.html 的 DOM 結構(標籤、屬性、文字)逐一相同才算通過;不開瀏覽器。
//
//   node scripts/site-to-react.mjs --course web            一整門課(還沒轉的)
//   node scripts/site-to-react.mjs lp27-secret lp24-arch   指定版本
//   node scripts/site-to-react.mjs --list 名單.txt          版本名稱從檔案讀(空白或換行分隔)
//   加 --to full-course:元件(連同 styles.css、script.js)寫到 content/live/full-course/site/<版本>/
//   加 --delete:比對相同的才刪舊版(--to 時刪原本整個資料夾,否則只刪 index.html);刪之前整個資料夾打包到 ~/Documents
//
// 可以好幾個同時跑(各跑各的版本,不改任何共用的檔)。
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LIVE = path.join(WEB, 'src/content/live')
const argv = process.argv.slice(2)
const del = argv.includes('--delete')
const ci = argv.indexOf('--course')
const course = ci >= 0 ? argv[ci + 1] : null
const valueOf = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : null)
const to = valueOf('--to')
const list = valueOf('--list')
const names = [
  ...argv.filter((a, i) => !a.startsWith('--') && !['--course', '--to', '--list'].includes(argv[i - 1])),
  ...(list ? fs.readFileSync(list, 'utf8').split(/\s+/).filter(Boolean) : []),
]

const all = fs.readdirSync(LIVE).flatMap((c) => {
  const dir = path.join(LIVE, c, 'site')
  return fs.existsSync(dir) ? fs.readdirSync(dir).map((n) => ({ course: c, name: n, dir: path.join(dir, n) })) : []
})
const todo = all.filter((s) => (course ? s.course === course : names.includes(s.name)) && fs.existsSync(path.join(s.dir, 'index.html')))
for (const n of names) if (!todo.some((s) => s.name === n)) console.warn(`略過 ${n}:找不到或沒有 index.html`)
if (!todo.length) process.exit(console.error('沒有要轉的版本') ?? 1)

// ---------- 產生 JSX ----------
const ATTR = Object.fromEntries(
  ('className:class htmlFor:for colSpan:colspan rowSpan:rowspan spellCheck:spellcheck noValidate:novalidate inputMode:inputmode autoComplete:autocomplete autoFocus:autofocus ' +
    'readOnly:readonly maxLength:maxlength minLength:minlength tabIndex:tabindex contentEditable:contenteditable enterKeyHint:enterkeyhint autoCapitalize:autocapitalize ' +
    'dateTime:datetime crossOrigin:crossorigin srcSet:srcset useMap:usemap encType:enctype accessKey:accesskey autoPlay:autoplay playsInline:playsinline')
    .split(' ')
    .map((p) => p.split(':').reverse()),
)
const NUMERIC = new Set(['colSpan', 'rowSpan', 'tabIndex', 'maxLength', 'minLength', 'rows', 'cols', 'size', 'span', 'start'])
const BOOL = new Set(['disabled', 'hidden', 'required', 'open', 'multiple', 'readOnly', 'noValidate', 'autoFocus', 'reversed', 'controls', 'loop', 'muted', 'autoPlay', 'playsInline'])
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())

function styleExpr(css) {
  const decls = css.match(/(?:[^;"'()]|"[^"]*"|'[^']*'|\((?:[^()"']|"[^"]*"|'[^']*'|\([^()]*\))*\))+/g) ?? []
  let custom = false
  const props = decls.flatMap((d) => {
    const i = d.indexOf(':')
    if (i < 0) return []
    const k = d.slice(0, i).trim()
    const v = d.slice(i + 1).trim()
    if (/!important/.test(v)) throw new Error(`style 用了 !important:${css}`)
    if (k.startsWith('--')) custom = true
    const key = k.startsWith('--') ? JSON.stringify(k) : camel(k.toLowerCase().replace(/^-ms-/, 'ms-'))
    return [`${key}: ${JSON.stringify(v)}`]
  })
  return `{{ ${props.join(', ')} }${custom ? ' as React.CSSProperties' : ''}}`
}

function attrExpr(tag, svg, [name, value]) {
  if (name.startsWith('on')) {
    // 演員一律擋掉表單送出,這一句本來就沒作用
    if (name === 'onsubmit' && /^return false;?$/.test(value.trim())) return null
    throw new Error(`<${tag}> 有行內事件 ${name}="${value}",要手工處理`)
  }
  if (name === 'style') return `style=${styleExpr(value)}`
  let key = ATTR[name] ?? name
  if (svg && !/^(data|aria)-/.test(name)) key = name === 'class' ? 'className' : camel(name.replace(':', '-'))
  if ((tag === 'input' || tag === 'textarea') && name === 'value') key = 'defaultValue'
  if (tag === 'input' && name === 'checked') return 'defaultChecked'
  if (BOOL.has(key) && (value === '' || value === name)) return key
  if (NUMERIC.has(key) && /^-?\d+$/.test(value)) return `${key}={${value}}`
  return /["\\\n\r&]/.test(value) ? `${key}={${JSON.stringify(value)}}` : `${key}="${value}"`
}

const textExpr = (t) => (/[{}<>&\n\r\t]/.test(t) || /^\s|\s$/.test(t) ? `{${JSON.stringify(t)}}` : t)

function jsx(node, depth) {
  const pad = '  '.repeat(depth)
  if (typeof node === 'string') return pad + textExpr(node)
  const { tag, svg, attrs, children } = node
  let list = attrs
  let kids = children
  const extra = []
  if (tag === 'option') list = attrs.filter(([k]) => k !== 'selected')
  if (tag === 'select') {
    const options = (ns) => ns.flatMap((n) => (typeof n === 'string' ? [] : n.tag === 'option' ? [n] : options(n.children)))
    const chosen = options(children).filter((o) => o.attrs.some(([k]) => k === 'selected'))
    if (chosen.length) {
      const v = chosen.at(-1).attrs.find(([k]) => k === 'value')?.[1] ?? chosen.at(-1).children.join('').trim()
      extra.push(`defaultValue=${JSON.stringify(v)}`)
    }
  }
  if (tag === 'textarea' && kids.length) {
    extra.push(`defaultValue={${JSON.stringify(kids.join(''))}}`)
    kids = []
  }
  const open = [tag, ...list.map((a) => attrExpr(tag, svg, a)).filter(Boolean), ...extra].join(' ')
  if (!kids.length) return `${pad}<${open} />`
  if (kids.length === 1 && typeof kids[0] === 'string') return `${pad}<${open}>${textExpr(kids[0])}</${tag}>`
  return `${pad}<${open}>\n${kids.map((k) => jsx(k, depth + 1)).join('\n')}\n${pad}</${tag}>`
}

const pascal = (s) => s.split(/[^a-zA-Z0-9]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('').replace(/^(\d)/, 'Site$1')

function moduleText(site, title, nodes) {
  const has = (f) => fs.existsSync(path.join(site.dir, f))
  const imports = [has('styles.css') && "import css from './styles.css?raw'", has('script.js') && "import js from './script.js?raw'"].filter(Boolean)
  const exports = [has('styles.css') && 'css', has('script.js') && 'js'].filter(Boolean)
  return `// ${site.name}:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
${imports.join('\n')}${imports.length ? '\n\n' : ''}export const title = ${JSON.stringify(title)}
${exports.length ? `export { ${exports.join(', ')} }\n` : ''}
export default function ${pascal(site.name)}() {
  return (
    <>
${nodes.map((n) => jsx(n, 3)).join('\n')}
    </>
  )
}
`
}

// ---------- 解析 HTML ----------
// 只認寫得完整的 HTML(每個標籤都有結尾),遇到瀏覽器會自己猜的寫法就報錯,交給人處理。
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '))
const RAWTEXT = new Set(['script', 'style', 'title', 'textarea'])
const BLOCK = new Set('address article aside blockquote details dialog div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main menu nav ol p pre section table ul'.split(' '))
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', times: '×', middot: '·', larr: '←', rarr: '→', uarr: '↑', darr: '↓', hellip: '…', mdash: '—', ndash: '–', copy: '©', check: '✓', ensp: ' ', emsp: ' ', thinsp: ' ' }
const SVG_CASE = Object.fromEntries(['viewBox', 'preserveAspectRatio', 'linearGradient', 'radialGradient', 'clipPath', 'textPath', 'foreignObject', 'gradientUnits', 'gradientTransform', 'markerWidth', 'markerHeight', 'refX', 'refY', 'pathLength', 'patternUnits', 'clipPathUnits', 'markerUnits', 'stdDeviation', 'textLength'].map((n) => [n.toLowerCase(), n]))

const decode = (t) =>
  t.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    if (!(e in ENTITY)) throw new Error(`不認得的 HTML 實體 ${m}(加進 ENTITY)`)
    return ENTITY[e]
  })

function parseHtml(source) {
  const html = source.replace(/\r\n?/g, '\n')
  const root = { tag: '#root', attrs: [], children: [] }
  const stack = [root]
  const top = () => stack.at(-1)
  const addText = (t) => {
    const c = top().children
    if (typeof c.at(-1) === 'string') c[c.length - 1] += t
    else if (t) c.push(t)
  }
  const token = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][^\s>]*)\s*>|<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'=<>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g
  let last = 0
  for (let m = token.exec(html); m; m = token.exec(html)) {
    addText(decode(html.slice(last, m.index)))
    last = token.lastIndex
    if (m[1]) {
      const tag = m[1].toLowerCase()
      if (top().tag.toLowerCase() !== tag) throw new Error(`</${tag}> 對不上 <${top().tag}>`)
      stack.pop()
    } else if (m[2]) {
      const lower = m[2].toLowerCase()
      const svg = lower === 'svg' || !!top().svg
      const tag = svg ? (SVG_CASE[lower] ?? lower) : lower
      if (!svg && top().tag === 'p' && BLOCK.has(tag)) throw new Error(`<p> 裡面放了 <${tag}>`)
      if (!svg && ((tag === 'li' && top().tag === 'li') || (tag === 'option' && top().tag === 'option'))) throw new Error(`<${tag}> 沒有結尾`)
      // 瀏覽器會替直接放在 <table> 裡的 <tr> 補 <tbody>
      if (tag === 'tr' && top().tag === 'table') {
        const prev = top().children.findLast((c) => typeof c !== 'string')
        if (prev?.implied) stack.push(prev)
        else {
          const body = { tag: 'tbody', svg: false, attrs: [], children: [], implied: true }
          top().children.push(body)
          stack.push(body)
        }
      } else if (top().implied && tag !== 'tr') stack.pop()
      const attrs = [...m[3].matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map((a) => {
        const k = a[1].toLowerCase()
        return [svg ? (SVG_CASE[k] ?? k) : k, decode(a[2] ?? a[3] ?? a[4] ?? '')]
      })
      const el = { tag, svg, attrs, children: [] }
      top().children.push(el)
      if (VOID.has(tag) || (m[4] && svg)) continue
      if (RAWTEXT.has(tag)) {
        const close = new RegExp(`</${tag}\\s*>`, 'ig')
        close.lastIndex = last
        const end = close.exec(html)
        if (!end) throw new Error(`<${tag}> 沒有結尾`)
        let text = html.slice(last, end.index)
        if (tag === 'textarea') text = decode(text.replace(/^\n/, ''))
        if (tag === 'title') text = decode(text)
        if (text) el.children.push(text)
        last = token.lastIndex = close.lastIndex
        continue
      }
      if (tag === 'pre' && html[last] === '\n') last += 1
      stack.push(el)
    }
    if (top().implied && m[1]?.toLowerCase() === 'tr') stack.pop()
  }
  addText(decode(html.slice(last)))
  if (stack.length > 1) throw new Error(`<${top().tag}> 沒有結尾`)
  return root
}

const find = (node, tag) => (node.tag === tag ? node : node.children.reduce((hit, c) => hit ?? (typeof c === 'string' ? null : find(c, tag)), null))

/** CSS 裡會保留空白的規則,取每個選擇器最後一段的標籤、class、id(寧可多抓) */
function preservedSelectors(css) {
  const keys = new Set(['pre', 'textarea'])
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/white-space(-collapse)?\s*:\s*(pre|break-spaces|preserve)/.test(m[2])) continue
    for (const sel of m[1].split(',')) {
      const lastPart = sel.trim().replace(/::?[a-z-]+(\([^)]*\))?/g, '').split(/[\s>+~]+/).filter(Boolean).at(-1) ?? '*'
      const found = lastPart.match(/[.#]?[a-zA-Z_-][\w-]*/g)
      for (const k of found ?? ['*']) keys.add(k)
    }
  }
  return keys
}

const GAP = /^[ \t\r\n]+$/
const TABLE = /^(table|thead|tbody|tfoot|tr|colgroup)$/

/** 和瀏覽器演員一樣取 <body> 的內容(去掉樣式表、script、style);純排版用的換行縮排收成一個空格,保留空白的地方照舊 */
function parseSite(html, css) {
  const root = parseHtml(html)
  const body = find(root, 'body')
  if (!body) throw new Error('index.html 沒有 <body>')
  // </body> 後面的空白,瀏覽器會收進 body
  const page = find(root, 'html') ?? root
  const tail = page.children.slice(page.children.indexOf(body) + 1).filter((c) => typeof c === 'string')
  const keys = preservedSelectors(css)
  const preserves = (n) => {
    const attr = Object.fromEntries(n.attrs)
    return keys.has('*') || keys.has(n.tag) || (attr.id && keys.has('#' + attr.id)) || (attr.class ?? '').split(/\s+/).some((c) => keys.has('.' + c)) || /white-space\s*:\s*(pre|break)/.test(attr.style ?? '')
  }
  const clean = (list, parent, keep) => {
    const out = []
    for (const n of list) {
      if (typeof n === 'string') {
        if (typeof out.at(-1) === 'string') out[out.length - 1] += n
        else out.push(n)
      } else if (!(n.tag === 'script' || n.tag === 'style' || (n.tag === 'link' && n.attrs.some(([k, v]) => k === 'rel' && v === 'stylesheet')))) out.push(n)
    }
    return out
      .filter((n) => !(typeof n === 'string' && GAP.test(n) && TABLE.test(parent)))
      .map((n) => {
        if (typeof n === 'string') return GAP.test(n) && !keep ? ' ' : n
        return { tag: n.tag, svg: n.svg, attrs: n.attrs, children: clean(n.children, n.tag, keep || preserves(n)) }
      })
  }
  const title = (find(root, 'title')?.children.join('') ?? '').replace(/[ \t\n]+/g, ' ').trim()
  return { title, nodes: clean([...body.children, ...tail], 'body', false) }
}

/** 比對用的標準寫法:屬性排序、style 拆成宣告、相鄰文字合併 */
function canon(node, parent = 'body') {
  if (typeof node === 'string') return JSON.stringify(node)
  const attrs = node.attrs
    // onsubmit="return false" 轉換時拿掉(演員一律擋表單送出)
    .filter(([k]) => k !== 'onsubmit')
    .map(([k, v]) => {
      if (k === 'style') return `style=${v.split(';').map((d) => d.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';')}`
      return `${k}=${JSON.stringify(v === k && /^(disabled|hidden|required|open|checked|selected|multiple|readonly|novalidate)$/.test(k) ? '' : v)}`
    })
    .sort()
  return `<${node.tag} ${attrs.join(' ')}>${canonList(node.children, node.tag)}</${node.tag}>`
}
function canonList(list, parent) {
  const out = []
  for (const n of list) {
    if (typeof n === 'string' && typeof out.at(-1) === 'string') out[out.length - 1] += n
    else out.push(n)
  }
  return out.filter((n) => !(typeof n === 'string' && GAP.test(n) && TABLE.test(parent))).map((n) => canon(typeof n === 'string' && GAP.test(n) ? ' ' : n, parent)).join('')
}

// ---------- 主流程 ----------
// 只用 Vite 在 Node 裡載入 tsx(不開埠、不監看)
const server = await createServer({
  root: WEB,
  configFile: false,
  logLevel: 'error',
  cacheDir: path.join(WEB, `node_modules/.cache/site-to-react/${process.pid}`),
  oxc: { jsx: { runtime: 'automatic' } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
})
const passed = []
const failed = []
const complaints = []
const realError = console.error
console.error = (...a) => complaints.push(String(a[0]).split('\n')[0])
try {
  for (const site of todo) {
    const out = to ? path.join(LIVE, to, 'site', site.name) : site.dir
    const tsx = path.join(out, 'index.tsx')
    let made = false
    try {
      const read = (dir, f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '')
      const { title, nodes } = parseSite(read(site.dir, 'index.html'), read(site.dir, 'styles.css'))
      if (out !== site.dir) {
        if (fs.existsSync(out)) throw new Error(`目的資料夾已經存在:${out}`)
        fs.mkdirSync(out, { recursive: true })
        made = true
        for (const f of ['styles.css', 'script.js']) if (fs.existsSync(path.join(site.dir, f))) fs.copyFileSync(path.join(site.dir, f), path.join(out, f))
      }
      fs.writeFileSync(tsx, moduleText({ ...site, dir: out }, title, nodes))

      complaints.length = 0
      const mod = await server.ssrLoadModule(`/src/content/live/${to ?? site.course}/site/${site.name}/index.tsx`)
      const rendered = renderToStaticMarkup(createElement(mod.default)).replace(/^(<link rel="preload"[^>]*>)+/, '')
      const got = canonList(parseHtml(rendered).children, 'body')
      const want = canonList(nodes, 'body')
      if (got !== want) {
        let k = 0
        while (got[k] === want[k]) k++
        throw new Error(`DOM 不同:\n原本 …${want.slice(Math.max(0, k - 80), k + 80)}…\n元件 …${got.slice(Math.max(0, k - 80), k + 80)}…`)
      }
      if (mod.title !== title) throw new Error('title 不同')
      for (const [key, f] of [['css', 'styles.css'], ['js', 'script.js']]) if ((mod[key] ?? '') !== read(site.dir, f)) throw new Error(`${f} 內容不同`)
      if (complaints.length) throw new Error(`React 警告:${[...new Set(complaints)].join(';')}`)
      passed.push({ ...site, out })
      console.log(`OK   ${site.course}/${site.name}`)
    } catch (e) {
      if (out === site.dir) fs.rmSync(tsx, { force: true })
      else if (made) fs.rmSync(out, { recursive: true, force: true })
      failed.push(site)
      console.log(`FAIL ${site.course}/${site.name}: ${e.message}`)
    }
  }
} finally {
  console.error = realError
  await server.close()
  fs.rmSync(path.join(WEB, `node_modules/.cache/site-to-react/${process.pid}`), { recursive: true, force: true })
}

if (del && passed.length) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  const tgz = path.join(os.homedir(), `Documents/evoleap-site-react-backup-${course ?? 'sites'}-${stamp}-${process.pid}.tgz`)
  const repo = path.resolve(WEB, '..')
  execFileSync('tar', ['czf', tgz, '-C', repo, ...passed.map((s) => path.relative(repo, s.dir))])
  for (const s of passed) fs.rmSync(s.out === s.dir ? path.join(s.dir, 'index.html') : s.dir, { recursive: true })
  console.log(`已打包 ${tgz},刪除 ${passed.length} 個舊版`)
}
console.log(`通過 ${passed.length},失敗 ${failed.length}${failed.length ? `:${failed.map((s) => s.name).join(' ')}` : ''}`)
process.exit(failed.length ? 1 : 0)
