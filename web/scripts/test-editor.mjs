#!/usr/bin/env node
// 影片編輯器(/member/editor)相關測試,獨立跑:
//   npm run test:editor            前端 + 後端都跑
//   npm run test:editor -- web     只跑前端(vitest)
//   npm run test:editor -- server  只跑後端(go test)
// 這裡就是「編輯器」這個標籤的定義:新增編輯器相關測試時,把檔案或測試名稱加進下面兩個清單。
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const webDir = join(here, '..')
const serverDir = join(here, '..', '..', 'server')

// 前端:編輯器目錄 + 場景正規化(編輯器與播放器共用)
const webTargets = ['src/member/editor', 'src/studio/interactive/sceneNormalize.test.ts']

// 後端:每個套件各自的測試名稱樣式(go test -run)
const goTargets = [
  ['./internal/api', 'LiveScene|LiveDraft|DraftScene|LiveScript|LiveProject'],
  ['./internal/livetools', '.'],
  ['./internal/scriptscene', '.'],
  ['./internal/scriptcheck', 'Scene'],
  ['./cmd/evoleap', 'MCP|Tool|Scene|Outline'],
]

const only = process.argv[2] // web | server | undefined
const run = (cmd, args, cwd) => {
  console.log(`\n$ ${cmd} ${args.join(' ')}   (${cwd})`)
  return spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' }).status ?? 1
}

let failed = 0
if (only !== 'server') failed += run('npx', ['vitest', 'run', ...webTargets], webDir) ? 1 : 0
if (only !== 'web') {
  for (const [pkg, pattern] of goTargets) {
    failed += run('go', ['test', pkg, '-run', pattern], serverDir) ? 1 : 0
  }
}
console.log(failed ? `\n編輯器測試:${failed} 組失敗` : '\n編輯器測試:全部通過')
process.exit(failed ? 1 : 0)
