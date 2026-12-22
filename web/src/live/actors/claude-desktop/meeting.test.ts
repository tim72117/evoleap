import { describe, expect, it } from 'vitest'
import actor from './actor'
import { meetCtx, meetingHtml, reduceMeeting } from './meeting'
import zh from './lang/zh-TW.json'
import en from './lang/en.json'
import type { ActorEvent } from '../../types'
// tsconfig 沒有 node 型別:用變數名稱動態載入,直接讀 css 原文(?raw 在 vitest 讀不到內容)
const nodeFs = 'node:fs'
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (p: URL, enc: string) => string }
const css = readFileSync(new URL('./meeting.css', import.meta.url), 'utf8')

const ev = (kind: string, step: Record<string, unknown>, p = 1, local = 99999): ActorEvent => ({ kind, step, start: 0, dur: 1000, local, p })
const init = () => actor.init!({})
const render = (events: ActorEvent[]) => {
  const st = reduceMeeting(events)!
  return { st, html: meetingHtml(st, meetCtx(undefined, zh.meeting)) }
}

describe('會議動作的檢查', () => {
  it('who 要在參與者裡', () => {
    expect(() => actor.apply!(init(), 'transcript', { transcript: '嗨', who: '路人' })).toThrow('不在參與者')
    const custom = actor.init!({ meeting: { people: [{ name: '甲' }] } })
    expect(() => actor.apply!(custom, 'transcript', { transcript: '嗨', who: '甲' })).not.toThrow()
  })
  it('值不合法時報錯,不能加 in', () => {
    expect(() => actor.apply!(init(), 'meet', { meet: 'x' } as never)).toThrow('meet 只能是')
    expect(() => actor.apply!(init(), 'meetWork', { meetWork: 'x' } as never)).toThrow('meetWork')
    expect(() => actor.apply!(init(), 'meetSide', { meetSide: 'x' } as never)).toThrow('meetSide')
    expect(() => actor.apply!(init(), 'meet', { meet: true, in: zh.title })).toThrow('不能加')
  })
  it('meetPick 要先有沒寫 pick 的 meetAnswer', () => {
    expect(() => actor.apply!(init(), 'meetPick', { meetPick: 'answer' })).toThrow('meetAnswer')
    const st = actor.apply!(init(), 'meetAnswer', { meetAnswer: '好' })
    expect(actor.apply!(st, 'meetPick', { meetPick: 'skip' }).meetPending).toBe(false)
    expect(actor.apply!(init(), 'meetAnswer', { meetAnswer: '好', pick: 'answer' }).meetPending).toBe(false)
  })
  it('長度與滑鼠', () => {
    expect(actor.duration('meetAnswer', { meetAnswer: 'x', pick: 'answer' }, {}, undefined)).toBe(2400)
    expect(actor.duration('meetDoc', { meetDoc: 't', blocks: [{ p: 'a' }, { p: 'b' }] }, {}, undefined)).toBe(1300)
    expect(actor.cursor!('meetPick', { meetPick: 'skip' }, undefined)?.moves[0].target).toBe('skipBtn')
    expect(actor.cursor!('meetAnswer', { meetAnswer: 'x', pick: 'answer' }, undefined)?.moves[0].target).toBe('answerBtn')
  })
})

describe('會議畫面', () => {
  it('沒有會議事件、meet:false 都不畫', () => {
    expect(reduceMeeting([ev('user', { user: 'a' })])).toBeNull()
    expect(reduceMeeting([ev('meet', { meet: true }), ev('meet', { meet: false })])!.on).toBe(false)
  })
  it('props.meeting.open:沒有任何會議動作也是會議視圖;meet:false 可關;say 進側欄',() => {
    expect(reduceMeeting([], true)!.on).toBe(true)
    expect(reduceMeeting([], false)).toBeNull()
    expect(reduceMeeting([ev('say', { say: '嗨' })], true)!.chat).toHaveLength(1)
    expect(reduceMeeting([ev('meet', { meet: false })], true)!.on).toBe(false)
  })
  it('一層視窗:會議視圖只畫在 .cd-meet 裡,不含視窗外框',() => {
    const { html } = render([ev('meet', { meet: true })])
    expect(html).not.toContain('cd-window')
    expect(html).not.toContain('cd-titlebar')
  })
  it('逐字稿逐行加入,外部來賓有標籤;say 進 Chat', () => {
    const events = [ev('meet', { meet: true }), ev('meetSide', { meetSide: 'transcript' }), ev('transcript', { transcript: '第一句', who: '小美' }), ev('transcript', { transcript: '第二句', who: '小明' })]
    const { html } = render(events)
    expect(html).toContain('第一句')
    expect(html).toContain('External')
    expect(html.lastIndexOf('第一句')).toBeLessThan(html.lastIndexOf('第二句'))
    const chat = render([ev('meet', { meet: true }), ev('say', { say: '好,我來做簡報。' }, 0.5)])
    expect(chat.st.chat[0]).toMatchObject({ who: 'Claude' })
    expect(chat.html).toContain('mt-who cl')
    // 會議沒開時 say 不進會議
    expect(reduceMeeting([ev('say', { say: '嗨' })])).toBeNull()
  })
  it('Answer 卡:pick 依時間點擊,結束後收成一行', () => {
    const step = { meetAnswer: '剛加入的是小美。', sees: '小美', pick: 'answer' }
    const open = (local: number, p: number) => render([ev('meet', { meet: true }), ev('meetAnswer', step, p, local)]).html
    expect(open(0, 0)).toContain('Answer')
    expect(open(1300, 0.5)).toContain('hov')
    expect(open(1700, 0.7)).toContain('press')
    expect(open(2400, 1)).toContain('Claude 已回答')
    const html = render([ev('meet', { meet: true }), ev('meetAnswer', { meetAnswer: 'x' }), ev('meetPick', { meetPick: 'skip' }, 1, 5000)]).html
    expect(html).toContain('已略過')
  })
  it('四種工作區:內容依進度長出,同一動作重播結果一樣', () => {
    const doc = (p: number) => render([ev('meet', { meet: true }), ev('meetDoc', { meetDoc: '文件', blocks: [{ h: 'A' }, { p: 'B' }, { todo: [['C', true]] }] }, p)])
    expect(doc(0.2).html).toContain('<h3>A</h3>')
    expect(doc(0.2).html).not.toContain('<p>B</p>')
    expect(doc(1).html).toBe(doc(1).html)
    expect(doc(1).st.tabs).toEqual(['notes', 'doc'])
    const board = render([ev('meet', { meet: true }), ev('meetBoard', { meetBoard: '白板', boxes: [{ id: 'a', text: 'AA', x: 0, y: 0 }, { id: 'b', text: 'BB', x: 300, y: 0 }], arrows: [['a', 'b']] }, 1)]).html
    expect(board).toContain('marker-end')
    expect(board).toContain('BB')
    const slides = render([ev('meet', { meet: true }), ev('meetSlides', { meetSlides: [{ title: 'S1' }, { title: 'S2', bullets: ['x'] }], page: 1 })]).html
    expect(slides).toContain('2 / 2')
    const dash = render([ev('meet', { meet: true }), ev('meetDash', { meetDash: '儀表板' })]).html
    expect(dash).toContain('mt-kpi')
    expect(dash).toContain('polyline')
    // 之後切回別的分頁
    const back = render([ev('meet', { meet: true }), ev('meetDoc', { meetDoc: '文件' }), ev('meetWork', { meetWork: 'notes' })])
    expect(back.st.work).toBe('notes')
    expect(back.html).toContain('data-tab="doc"')
  })
  it('文字做了跳脫,沒有內建真實姓名', () => {
    const { html } = render([ev('meet', { meet: true }), ev('meetChat', { meetChat: '<b>x</b>', who: '小明' })])
    expect(html).toContain('&lt;b&gt;')
  })
  it('lang 兩種語言都有會議文字', () => {
    expect(Object.keys(en.meeting).sort()).toEqual(Object.keys(zh.meeting).sort())
  })
  it('淺色(預設)與深色(.dark)定義同一組 --mt-* 變數,其餘規則不寫色碼', () => {
    const block = (sel: string): string => css.slice(css.indexOf(`${sel} {`)).split('}')[0]
    const names = (b: string): string[] => [...b.matchAll(/(--mt-[\w-]+):/g)].map((m) => m[1]).sort()
    const light = names(block('.A-claude-desktop'))
    expect(light.length).toBeGreaterThan(20)
    expect(names(block('.A-claude-desktop.dark'))).toEqual(light)
    const rest = css.replace(/\.A-claude-desktop(\.dark)? \{[^}]*\}/g, '')
    expect((rest.match(/#[0-9a-fA-F]{3,6}\b/g) ?? []).filter((c: string) => !/^#fff(fff)?$/i.test(c))).toEqual([])
  })
  it('圖表與白板的顏色走 class,不寫死在 svg 屬性', () => {
    const dash = render([ev('meet', { meet: true }), ev('meetDash', { meetDash: 'd' })]).html
    expect(dash).not.toMatch(/(stroke|fill)="#/)
    const board = render([ev('meet', { meet: true }), ev('meetBoard', { meetBoard: 'b' })]).html
    expect(board).not.toMatch(/(stroke|fill)="#/)
  })
})

describe('會議頁(claude.ai/meetings)', () => {
  const rows = [{ title: '產品週會', time: '14:00', end: '15:00', source: 'Google Meet', people: ['小美', '小明'] }]
  const page = (extra: ActorEvent[] = [], p = 1) => render([ev('meetHome', { meetHome: true }), ev('meetList', { meetList: rows, connected: true }, p), ...extra])
  it('開頁:導覽(會議選中)、分頁、已連接、列表', () => {
    const { st, html } = page()
    expect(st.home).not.toBeNull()
    expect(html).toContain('mt-nav on')
    expect(html).toContain('即將開始')
    expect(html).toContain('已連接 Google 行事曆')
    expect(html).toContain('產品週會')
    expect(html).toContain('Add Claude')
    expect(html).not.toContain('mt-side')
  })
  it('空狀態、逐列長出、過去分頁', () => {
    expect(render([ev('meetHome', { meetHome: true })]).html).toContain('沒有即將開始')
    expect(page([], 0).html).not.toContain('產品週會')
    const past = page([ev('meetTab', { meetTab: 'past' })]).html
    expect(past).toContain('沒有過去的會議')
    expect(past).not.toContain('Add Claude')
    const withPast = render([ev('meetHome', { meetHome: true, tab: 'past' }), ev('meetList', { meetList: [{ title: '舊會議' }], tab: 'past' })]).html
    expect(withPast).toContain('舊會議')
  })
  it('meetAdd 依時間 hover → press → 已加入;meetHome:false 回到原畫面', () => {
    const at = (local: number) => page([ev('meetAdd', { meetAdd: '產品週會' }, local / 1800, local)]).html
    expect(at(100)).not.toContain('hov')
    expect(at(700)).toContain('mt-add hov')
    expect(at(1100)).toContain('press')
    expect(at(1500)).toContain('已加入')
    expect(at(1500)).toContain('mt-row sel')
    expect(render([ev('meetHome', { meetHome: true }), ev('meetHome', { meetHome: false })])!.st.home).toBeNull()
  })
  it('檢查:meetSelect/meetAdd 名稱要在 meetList 裡;值不合法丟錯', () => {
    const st = actor.apply!(init(), 'meetList', { meetList: rows })
    expect(() => actor.apply!(st, 'meetAdd', { meetAdd: '產品週會' })).not.toThrow()
    expect(() => actor.apply!(st, 'meetSelect', { meetSelect: '沒有' })).toThrow('meetList')
    expect(() => actor.apply!(init(), 'meetAdd', { meetAdd: '產品週會' })).toThrow('meetList')
    expect(() => actor.apply!(init(), 'meetTab', { meetTab: 'x' } as never)).toThrow('meetTab')
    expect(() => actor.apply!(init(), 'meetList', { meetList: [{}] } as never)).toThrow('title')
    expect(actor.duration('meetAdd', { meetAdd: '產品週會' }, {}, undefined)).toBe(1800)
    expect(actor.cursor!('meetAdd', { meetAdd: '產品週會' }, undefined)?.moves[0].target).toBe('addBtn')
  })
})

describe('側欄 More → Meetings(開啟位置)', () => {
  const home = (local: number, extra: Record<string, unknown> = {}) => render([ev('sideMore', { sideMore: true, pick: 'Meetings', ...extra }, Math.min(1, local / 2600), local)]).html
  it('真實側欄項目與順序', () => {
    const html = home(0)
    const order = ['New', 'Search', 'Projects', 'Artifacts', 'On-call', 'Plugins', 'More'].map((k) => html.indexOf(`</i>${k}`))
    expect(order.every((x) => x > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(html).toContain('Beta')
    expect(html).toContain('No folder')
  })
  it('pick:按 More → 選單 → 移到 Meetings 按下 → 會議頁', () => {
    expect(home(300)).not.toContain('mt-menu')
    expect(home(600)).toContain('mt-nav hov')
    expect(home(1000)).toContain('mt-nav on')
    expect(home(1200)).toContain('data-menu')
    expect(home(1200)).toContain('Scheduled')
    expect(home(1800)).toMatch(/mt-mi hov"[^>]*data-side="Meetings"/)
    expect(home(2200)).toContain('press')
    const done = home(2600)
    expect(done).not.toContain('data-menu')
    expect(done).toContain('即將開始')
  })
  it('沒有 pick:選單開著,hover 停在項目;false 收起;檢查值', () => {
    const open = render([ev('sideMore', { sideMore: true, hover: 'Explore' })]).html
    expect(open).toContain('data-menu')
    expect(open).toMatch(/mt-mi hov"[^>]*data-side="Explore"/)
    expect(render([ev('sideMore', { sideMore: true }), ev('sideMore', { sideMore: false })]).html).not.toContain('data-menu')
    expect(() => actor.apply!(init(), 'sideMore', { sideMore: true, pick: 'Nope' } as never)).toThrow('sideMore')
    expect(actor.duration('sideMore', { sideMore: true, pick: 'Meetings' }, {}, undefined)).toBe(2600)
    expect(actor.cursor!('sideMore', { sideMore: true, pick: 'Meetings' }, undefined)?.moves.map((m) => m.target)).toEqual(['sideMore', 'sideItem:Meetings'])
  })
})

describe('AI 面板就地演出(user 進側欄 Chat)', () => {
  it('會議開著:user 送出後是「我」的氣泡;沒開時不理', () => {
    const st = reduceMeeting([ev('meet', { meet: true }), ev('user', { user: '我答應了哪些事?' }, 1), ev('say', { say: '三件' })])!
    expect(st.chat.map((c) => c.type)).toEqual(['msg', 'msg'])
    const html = meetingHtml(st, meetCtx(undefined, zh.meeting))
    expect(html).toContain('mt-msg me')
    expect(html).toContain('我答應了哪些事?')
    expect(reduceMeeting([ev('user', { user: 'x' })])).toBeNull()
    expect(reduceMeeting([ev('meet', { meet: true }), ev('user', { user: 'x' }, 0.5)])!.chat).toHaveLength(0)
  })
  it('props.meeting.open 時不用 meet 動作也進側欄', () => {
    expect(reduceMeeting([ev('user', { user: 'x' })], true)!.chat).toHaveLength(1)
  })
})

describe('側欄輸入區不破版', () => {
  it('側欄裡只留輸入列與送出鈕,chip 列不顯示、可換行', () => {
    const rule = (sel: string): string => css.split('\n').filter((l) => l.includes(sel)).join('\n')
    expect(rule('.mt-chost .cd-bar > :not(.cd-send)')).toContain('display: none')
    expect(rule('.mt-chost .cd-bar {')).toContain('flex-wrap: wrap')
    expect(rule('.mt-chost { overflow')).toContain('hidden')
    expect(rule('.mt-chost .cd-composer')).toContain('max-width: 100%')
  })
  it('側欄輸入區的提示字是會議的 Message everyone and Claude', () => {
    expect(en.meeting.placeholder).toBe('Message everyone and Claude')
  })
})

describe('側欄輸入區搬運(composer 目標不落空)', () => {
  it('側欄 Chat 留出輸入區的空間,真正的輸入區由 actor 搬進 .mt-chost', () => {
    const html = render([ev('meet', { meet: true })]).html
    expect(html).toContain('mt-cspace')
    expect(html).not.toContain('mt-compose')
    expect(css).toContain('.mt-chost')
  })
})

describe('窄容器(浮動矩形、手機直式)的工作區分頁列', () => {
  const rule = (sel: string): string => css.split('\n').filter((l) => l.includes(sel)).join('\n')
  it('分頁不被壓縮成單字:不縮小、可橫向捲動;Invite 固定右側', () => {
    expect(rule('.mt-wt { flex: 0 0 auto')).toContain('white-space: nowrap')
    expect(rule('.mt-wtabs { flex-wrap')).toContain('overflow-x: auto')
    expect(rule('.mt-wr { flex: none')).toContain('position: sticky')
  })
  it('窄容器:非選中分頁只剩圖示、側欄縮窄、文件標題縮字級', () => {
    expect(css).toMatch(/@container \(max-width: 56em\)[^@]*\.mt-wt:not\(\.on\) \.mt-wtl \{ display: none/)
    expect(css).toMatch(/@container \(max-width: 56em\)[^@]*\.mt-side \{ width: 34%; min-width: 7em/)
    expect(css).toMatch(/@container \(max-width: 36em\)[^@]*\.mt-doc h2 \{ font-size: 1\.25em/)
  })
  it('分頁標籤的文字包在 .mt-wtl(窄時可隱藏),圖示在 i 裡', () => {
    const html = render([ev('meet', { meet: true }), ev('meetDoc', { meetDoc: '文件' })]).html
    expect(html).toContain('<span class="mt-wtl">文件</span>')
    expect(html).toContain('<span class="mt-wtl">')
    expect(html).toMatch(/<i aria-hidden="true"><svg/)
  })
})

describe('展示區動態切換 meetFocus', () => {
  const ctx = meetCtx(undefined, zh.meeting as never)
  const html = (evs: ActorEvent[], d?: 'side' | 'work' | 'both' | 'auto') => meetingHtml(reduceMeeting(evs, true, d)!, d ? meetCtx({ focus: d } as never, zh.meeting as never) : ctx)
  it('預設 auto:最近動作決定展示區', () => {
    expect(html([ev('meetChat', { meetChat: { who: '小明', text: 'hi' } })])).toContain('data-area="side"')
    expect(html([ev('meetChat', { meetChat: { who: '小明', text: 'hi' } }), ev('meetDoc', { meetDoc: 1 })])).toContain('data-area="work"')
  })
  it('meetFocus 與 props 預設', () => {
    expect(html([ev('meetFocus', { meetFocus: 'work' })])).toContain('data-focus="work"')
    expect(html([], 'side')).toContain('data-focus="side"')
    expect(html([ev('meetFocus', { meetFocus: 'both' })], 'side')).toContain('data-focus="both"')
  })
  it('驗證與時長', () => {
    expect(actor.kinds).toContain('meetFocus')
    expect(() => actor.apply!(init(), 'meetFocus', { meetFocus: 'x' } as never)).toThrow('meetFocus')
    expect(() => actor.apply!(init(), 'meetFocus', { meetFocus: 'work' })).not.toThrow()
  })
  it('CSS:窄容器才縮合、有過場與減少動態', async () => {
    const fsName = 'node:fs'
    const fs = (await import(/* @vite-ignore */ fsName)) as { readFileSync: (p: string, e: string) => string }
    const css = fs.readFileSync(new URL('./meeting.css', import.meta.url).pathname, 'utf8')
    const i = css.indexOf('展示區動態切換')
    const tail = css.slice(i)
    expect(tail).toMatch(/@container \(max-width: 56em\)[\s\S]*data-focus="work"[\s\S]*\.mt-strip/)
    expect(tail).toContain('transition: flex-basis')
    expect(tail).toContain('prefers-reduced-motion')
    expect(tail.split('@container')[0]).not.toMatch(/data-focus="side"/)
  })
})

describe('輸入區跟著側欄(meetFocus 縮合)', () => {
  it('CSS 規則', async () => {
    const fsName = 'node:fs'
    const fs = (await import(/* @vite-ignore */ fsName)) as { readFileSync: (p: string, e: string) => string }
    const css = fs.readFileSync(new URL('./meeting.css', import.meta.url).pathname, 'utf8')
    const tail = css.slice(css.indexOf('輸入區(.mt-chost)跟著側欄'))
    expect(tail).toMatch(/data-eff="side"\] \.mt-chost \{ width: calc\(100% - 3\.2em\)/)
    expect(tail).toMatch(/data-eff="work"\] \.mt-chost \{ display: none/)
    expect(tail).toContain('horizontal-tb')
  })
})

describe('浮動工具列單排', () => {
  it('nowrap 與窄容器收圖示', async () => {
    const fsName = 'node:fs'
    const fs = (await import(/* @vite-ignore */ fsName)) as { readFileSync: (p: string, e: string) => string }
    const css = fs.readFileSync(new URL('./meeting.css', import.meta.url).pathname, 'utf8')
    const tail = css.slice(css.indexOf('單排:浮動工具列'))
    expect(tail).toMatch(/\.mt-float \{ flex-wrap: nowrap; white-space: nowrap; max-width: calc\(100% - 1em\)/)
    expect(tail).toMatch(/\.mt-float > \* \{ flex: none/)
    expect(tail).toMatch(/\.mt-fi \{ display: none/)
  })
})

describe('寬容器側欄寬度', () => {
  it('側欄與輸入區同用 clamp(16em, 28%, 24em),窄容器另設比例', async () => {
    const fsName = 'node:fs'
    const fs = (await import(/* @vite-ignore */ fsName)) as { readFileSync: (p: string, e: string) => string }
    const css = fs.readFileSync(new URL('./meeting.css', import.meta.url).pathname, 'utf8')
    expect(css).toMatch(/\.mt-side \{ width: clamp\(16em, 28%, 24em\)/)
    expect(css).toMatch(/\.mt-chost \{ position: absolute; left: 0; bottom: 0; width: clamp\(16em, 28%, 24em\)/)
    expect(css).toMatch(/\.mt-side \{ width: 34%; min-width: 7em; \}/)
  })
})
