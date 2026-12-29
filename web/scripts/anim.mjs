#!/usr/bin/env node
// npm run anim -- <場景.json> [check | sheet [from to focus] | preview | compare | trail [from to 角色] | speed [from to 角色]]
// npm run anim -- character <角色名或角色.json>
// npm run anim -- matrix [角色...]
// npm run anim -- <場景.json> channels [角色]
// npm run anim -- <場景.json> graph [角色] [--action N] [--channels a.rot,root.y] [--from ms] [--to ms] [--no-speed]
// npm run anim -- <場景.json> edit <角色> <op> [參數] [--action N|new] [--at ms]
//   set <通道> '<json>' | delete <通道> | delay <通道> <ms> | key <通道> <t> <值|null> [ease] | stagger <ms> <部位...> | convert
import fs from 'node:fs'
import path from 'node:path'
import { checkScene, formatIssues, graphSvg, matrixSvg, sheetSvg, speedSvg, trailSvg } from '../src/anim/index.ts'
import { closeAll, OUT, render } from './canvas/art.mjs'
import { channelList, characterSheet, editChannels, loadCharacters, readScene, writePreview } from './canvas/anim.mjs'

const [file, cmd = 'check', from, to, focus] = process.argv.slice(2)
if (!file) {
  console.error('用法:npm run anim -- art/anim/demo.json [check|sheet [from to focus]|preview]')
  process.exit(1)
}
if (file === 'character') {
  const r = await characterSheet(cmd === 'check' ? 'dot' : cmd)
  fs.mkdirSync(OUT, { recursive: true })
  const out = path.join(OUT, `${r.name}.character.png`)
  fs.writeFileSync(out, r.png)
  console.log(out)
  await closeAll()
  process.exit(0)
}
if (file === 'matrix') {
  const r = await render({ markup: matrixSvg(loadCharacters(process.argv.slice(3))), maxSide: 2400, save: false })
  fs.mkdirSync(OUT, { recursive: true })
  const out = path.join(OUT, 'matrix.png')
  fs.writeFileSync(out, r.png)
  console.log(out)
  await closeAll()
  process.exit(0)
}
/** 位置參數與 --旗標 分開 */
function parse(args) {
  const rest = []
  const flags = {}
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--no-speed') flags.speed = false
    else if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i]
    else rest.push(args[i])
  }
  return { rest, flags }
}
const num = (v) => {
  if (v === undefined) return undefined
  if (!Number.isFinite(Number(v))) throw new Error(`要是數字:${v}`)
  return Number(v)
}
if (cmd === 'edit') {
  const { rest, flags } = parse(process.argv.slice(4))
  const [actor, op, ...args] = rest
  const easeArg = (e) => (e?.startsWith('[') ? JSON.parse(e) : e)
  const edit = {
    set: () => ({ channel: args[0], value: JSON.parse(args[1]) }),
    delete: () => ({ channel: args[0] }),
    delay: () => ({ channel: args[0], ms: num(args[1]) }),
    key: () => ({ channel: args[0], t: num(args[1]), v: args[2] === 'null' ? null : Number.isFinite(Number(args[2])) ? Number(args[2]) : args[2], ease: easeArg(args[3]) }),
    stagger: () => ({ ms: num(args[0]), chain: args.slice(1) }),
    convert: () => ({}),
  }[op]
  if (!edit) {
    console.error('op 要是 set、delete、delay、key、stagger、convert')
    process.exit(1)
  }
  console.log(editChannels(file, { actor, action: flags.action, at: num(flags.at), op, ...edit() }))
  process.exit(0)
}
const scene = readScene({ path: file })
const name = path.basename(file, '.json')
console.log(formatIssues(checkScene(scene)))
if (cmd === 'channels') console.log(channelList(scene, from))
if (cmd === 'graph') {
  const { rest, flags } = parse(process.argv.slice(4))
  const o = { actor: rest[0], action: num(flags.action), channels: flags.channels?.split(','), from: num(flags.from), to: num(flags.to), speed: flags.speed }
  const r = await render({ markup: graphSvg(scene, o), maxSide: 2000, save: false })
  fs.mkdirSync(OUT, { recursive: true })
  const out = path.join(OUT, `${name}.${o.actor ?? scene.actors[0].id}.graph.png`)
  fs.writeFileSync(out, r.png)
  console.log(out)
  await closeAll()
}
if (cmd === 'preview') console.log(writePreview(scene, name))
if (cmd === 'compare') console.log(writePreview(scene, `${name}.compare`, { compare: { ...scene, lively: false } }))
if (cmd === 'trail' || cmd === 'speed') {
  const r = await render({ markup: (cmd === 'trail' ? trailSvg : speedSvg)(scene, { actor: focus, from: from ? Number(from) : undefined, to: to ? Number(to) : undefined }), maxSide: 1900, save: false })
  fs.mkdirSync(OUT, { recursive: true })
  const out = path.join(OUT, `${name}.${cmd}.png`)
  fs.writeFileSync(out, r.png)
  console.log(out)
  await closeAll()
}
if (cmd === 'sheet') {
  const r = await render({ markup: sheetSvg(scene, { from: from ? Number(from) : undefined, to: to ? Number(to) : undefined, focus }), maxSide: 1900, save: false })
  fs.mkdirSync(OUT, { recursive: true })
  const out = path.join(OUT, `${name}.sheet.png`)
  fs.writeFileSync(out, r.png)
  console.log(out)
  await closeAll()
}
