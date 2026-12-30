// 重算封面主視覺:先開 dev server,再 `node art/craft-cover/render.mjs [輸出檔] [光源張數] [寬] [dev server 網址]`(在 web/ 底下跑)。
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const [out = 'src/courses/covers/craft-wreath.webp', n = '220', w = '1600', base = 'http://localhost:5190'] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('console', (m) => m.type() === 'error' && console.error(m.text()))
page.on('pageerror', (e) => console.error(e))
await page.goto(`${base}/art/craft-cover/render.html?n=${n}&w=${w}`)
await page.waitForFunction(() => document.title === 'done', null, { timeout: 600000 })
const type = out.endsWith('.png') ? 'image/png' : 'image/webp'
const url = await page.evaluate((t) => document.getElementById('out').toDataURL(t, 0.86), type)
await writeFile(out, Buffer.from(url.split(',')[1], 'base64'))
await browser.close()
