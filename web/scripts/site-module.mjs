// site-module.mjs — 把示範網頁(content/live/<課程>/site/<版本>/index.tsx + styles.css、script.js)編成獨立的 ES module,
// 寫到 public/local/site-modules/(不進版控、不進映像),並更新 manifest.json。開著的 dev server 重新整理就換版。
// 格式與載入規則見 src/live/actors/browser/siteModules.ts。
//
//   npm run site:module -- lp27-secret [更多版本名稱]
//
// 要回到內建版:刪掉 public/local/site-modules/。
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LIVE = path.join(WEB, 'src/content/live')
const names = process.argv.slice(2)
if (!names.length) {
  console.error('用法:npm run site:module -- <版本名稱>…')
  process.exit(1)
}

const server = await createServer({
  root: WEB,
  configFile: false,
  logLevel: 'error',
  cacheDir: path.join(WEB, `node_modules/.cache/site-module/${process.pid}`),
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { API_VERSION, MODULE_DIR } = await server.ssrLoadModule('/src/live/actors/browser/siteModules.ts')
  const out = path.join(WEB, 'public', MODULE_DIR)
  const manifestFile = path.join(out, 'manifest.json')
  fs.mkdirSync(out, { recursive: true })
  let modules = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')).modules : []

  for (const name of names) {
    const course = fs.readdirSync(LIVE).find((c) => /^[\w-]+$/.test(name) && fs.existsSync(path.join(LIVE, c, 'site', name, 'index.tsx')))
    if (!course) throw new Error(`找不到 ${name}/index.tsx`)
    const m = await server.ssrLoadModule(`/src/content/live/${course}/site/${name}/index.tsx`)
    const site = { name, title: m.title, html: renderToStaticMarkup(createElement(m.default)), css: m.css ?? '', js: m.js ?? '' }
    const body = [`export const apiVersion = ${API_VERSION}`, ...Object.entries(site).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)}`), ''].join('\n')
    const version = createHash('sha256').update(body).digest('hex').slice(0, 10)
    const file = `${name}-${version}.js`
    fs.writeFileSync(path.join(out, file), body)
    // 同一版重編(例如改回原本的內容)移到最後,讓它成為最新
    modules = [...modules.filter((e) => !(e.name === name && e.version === version)), { name, version, url: MODULE_DIR + file, apiVersion: API_VERSION }]
    console.log(`${name} ${version} → public${MODULE_DIR}${file}`)
  }
  // 先寫暫存檔再改名,頁面不會讀到寫一半的清單
  fs.writeFileSync(`${manifestFile}.tmp`, JSON.stringify({ modules }, null, 2) + '\n')
  fs.renameSync(`${manifestFile}.tmp`, manifestFile)
} finally {
  await server.close()
}
