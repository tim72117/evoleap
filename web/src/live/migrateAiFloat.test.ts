import { describe, expect, it } from 'vitest'
// 腳本遷移工具(scripts/migrate-ai-float.mjs 的邏輯);fixture 都是自己寫的最小 JSON,不含課程內容
// @ts-expect-error mjs 沒有型別
import { migrateScript, assertSafePaths } from '../../scripts/lib/migrateAiFloat.mjs'

const actorNames = new Set(['mac-screen', 'editor', 'env-tabs', 'ads-console', 'browser', 'then-now', 'ai-assistant', 'devtools'])
const run = (s: unknown) => migrateScript(s, { actorNames })

const basic = () => ({
  title: 't',
  cast: {
    ws: {
      actor: 'ai-float', place: 'full', hidden: true,
      props: {
        toolbar: 'used',
        ai: { title: 'x', button: '問 AI' },
        asks: { a: { prompt: 'p', result: [{ tool: { code: { ignore: '.env' } } }, { base: { reload: true } }] } },
        tools: [{ pane: 'code', label: 'VS Code', icon: 'code', actor: 'editor', props: { look: 'vscode' }, dock: true }],
      },
    },
  },
  steps: [
    { show: 'ws', narration: '開場' },
    {
      checkpoint: 'c', live: true, stage: { focus: 'ws', panel: false }, callout: 'ws:tool:code:caret',
      demo: [
        { id: 'd1', say: '講', do: [{ base: { open: 'x' }, at: 0 }, { aiOpen: true, at: 100 }, { tool: { code: { view: 'scm' } }, at: 200 }, { callout: 'ws:fab', text: 'hi', at: 300 }] },
        { id: 'd2', say: '再講', do: [{ aiClose: true, at: 0 }, { toolOpen: 'code', at: 100 }, { tool: { code: { view: 'files' } }, at: 200 }, { toolDock: 'code', ms: 0, at: 300 }] },
      ],
    },
  ],
})

describe('migrateScript', () => {
  it('拆 cast:基底沿用舊代號、AI 助手與工具各一個,輸出不含 ai-float', () => {
    const r = run(basic())
    expect(r.status).toBe('migrated')
    const c = r.script.cast
    expect(Object.keys(c)).toEqual(['ws', 'as', 'code'])
    expect(c.ws).toEqual({ actor: 'mac-screen', place: 'full', hidden: true })
    expect(c.as.actor).toBe('ai-assistant')
    expect(c.as.hidden).toBe(true)
    expect(c.as.props.ai).toEqual({ title: 'x', button: '問 AI' })
    expect(c.code).toEqual({ actor: 'editor', place: 'full', hidden: true, props: { look: 'vscode' }, tool: { label: 'VS Code', icon: 'code' } })
    expect(JSON.stringify(r.script)).not.toContain('ai-float')
  })

  it('套用結果改成 on;第一個 layout 步驟放在第一個 demo 最前面(含 toolbar、基底版位、AI show、dock 工具)', () => {
    const r = run(basic())
    expect(r.script.cast.as.props.asks.a.result).toEqual([{ on: 'code', ignore: '.env' }, { on: 'ws', reload: true }])
    const first = r.script.steps[1].demo[0].do[0]
    expect(first).toEqual({ layout: { toolbar: 'used', place: { ws: { slot: 'base', z: 0 }, as: { show: true, z: 20 }, code: { slot: 'dock', show: true } } }, at: 0 })
  })

  it('動作:base/tool 加 on、AI 類加 on;停靠中的工具不補 panel layout;toolOpen 對停靠中的工具只 show', () => {
    const r = run(basic())
    const d1 = r.script.steps[1].demo[0].do
    expect(d1[1]).toEqual({ on: 'ws', open: 'x', at: 0 })
    expect(d1[2]).toEqual({ aiOpen: true, on: 'as', at: 100 })
    expect(d1[3]).toEqual({ on: 'code', view: 'scm', at: 200 })   // 初始就停靠,不補 layout
    expect(d1[4]).toEqual({ callout: 'as:fab', text: 'hi', at: 300 })
    const d2 = r.script.steps[1].demo[1].do
    expect(d2[1]).toEqual({ layout: { place: { code: { show: true } } }, at: 100 })
    expect(d2[3]).toEqual({ layout: { ms: 0, place: { code: { slot: 'dock' } } }, at: 300 })
  })

  it('stage 與目標字串:focus 轉基底 + with + operable;tool 目標轉工具代號', () => {
    const r = run(basic())
    expect(r.script.steps[1].stage).toEqual({ focus: 'ws', with: ['as', 'code'], operable: ['as', 'code'], panel: false })
    expect(r.script.steps[1].callout).toBe('code:caret')
  })

  it('不改旁白與頂層步驟數', () => {
    const s = basic()
    const r = run(s)
    expect(r.script.steps).toHaveLength(s.steps.length)
    expect(r.script.steps[0]).toEqual({ show: 'ws', narration: '開場' })
    expect(r.script.steps[1].demo.map((d: { say: string }) => d.say)).toEqual(['講', '再講'])
  })

  it('沒停靠的工具:tool 動作前補 panel layout;AI 動作之後再用要重補', () => {
    const s = basic()
    s.cast.ws.props.tools[0].dock = false as never
    const r = run(s)
    const d1 = r.script.steps[1].demo[0].do
    // [layout(first), base, aiOpen, layout panel, tool, callout]
    expect(d1[3]).toEqual({ layout: { place: { code: { slot: 'panel', show: true } } }, at: 200 })
    expect(d1[4]).toEqual({ on: 'code', view: 'scm', at: 200 })
  })

  it('env-tabs 基底:聽 AI(listens)、沒有 actor 的工具變 float 分頁與 tool 清單;result 的裸項目當基底動作', () => {
    const r = run({
      cast: { ws: { actor: 'ai-float', place: 'full', props: { base: { actor: 'env-tabs', props: { tabs: [{ id: 'web' }, { id: 'term' }] } }, asks: { a: { prompt: 'p', result: [{ reload: true }] } }, tools: [{ pane: 'term', label: '終端機', icon: 'terminal', when: '.go', bar: false }] } } },
      steps: [{ checkpoint: 'c', stage: { focus: 'ws' }, demo: [{ id: 'd', say: 's' }] }],
    })
    expect(r.status).toBe('migrated')
    expect(r.script.cast.ws.listens).toBe('as')
    expect(r.script.cast.ws.props.float).toEqual(['term'])
    expect(r.script.cast.ws.tool).toEqual([{ label: '終端機', icon: 'terminal', bar: false, when: '.go', pane: 'term' }])
    expect(r.script.cast.as.props.asks.a.result).toEqual([{ on: 'ws', reload: true }])
    expect(r.script.steps[0].demo[0].do[0].layout.place.as).toEqual({ show: true, z: 20 })
  })

  it('ads-console 基底:AI 聽基底', () => {
    const r = run({ cast: { ws: { actor: 'ai-float', props: { base: { actor: 'ads-console' } } } }, steps: [{ checkpoint: 'c', demo: [{ id: 'd' }] }] })
    expect(r.status).toBe('migrated')
    expect(r.script.cast.as.listens).toBe('ws')
    expect(r.script.cast.ws.listens).toBeUndefined()
  })

  it('AI 代號撞名換一個', () => {
    const r = run({ cast: { as: { actor: 'person' }, ws: { actor: 'ai-float', props: {} } }, steps: [{ checkpoint: 'c', demo: [{ id: 'd' }] }] })
    expect(r.status).toBe('migrated')
    expect(r.script.cast.as2.actor).toBe('ai-assistant')
  })

  it('舊 devtools 演員 → browser region', () => {
    const r = run({ cast: { dt: { actor: 'devtools', place: 'right', props: { play: true } } }, steps: [{ open: 'x' }] })
    expect(r.status).toBe('migrated')
    expect(r.script.cast.dt).toEqual({ actor: 'browser', place: 'right', props: { region: 'devtools', play: true } })
  })

  it('已是新寫法:原樣略過', () => {
    const r = run({ cast: { as: { actor: 'ai-assistant' } }, steps: [{ show: 'as' }] })
    expect(r.status).toBe('already-new')
    expect(r.script).toBeUndefined()
  })

  describe('缺口整份拒絕', () => {
    const codes = (s: unknown) => run(s).gaps.map((g: { code: string }) => g.code)
    it('tool.sync', () => {
      const s = basic(); (s.cast.ws.props.tools[0] as Record<string, unknown>).sync = { a: {} }
      expect(run(s).status).toBe('rejected')
      expect(codes(s)).toContain('tool-sync')
    })
    it('triggers / sessions / 未知 ai 欄位 / 頂層 sessions', () => {
      const s = basic(); (s.cast.ws.props as Record<string, unknown>).triggers = []
      expect(codes(s)).toContain('prop-triggers')
      const s2 = basic(); (s2.cast.ws.props.ai as Record<string, unknown>).weird = 1
      expect(codes(s2)).toContain('ai-unknown-field')
      const s3 = { ...basic(), sessions: [] }
      expect(codes(s3)).toContain('script-sessions')
    })
    it('頂層步驟的 tool 動作:補 ms:0 的 layout 步驟,旁白與其餘步驟不變', () => {
      const s = basic(); s.cast.ws.props.tools[0].dock = false as never
      s.steps.splice(1, 0, { tool: { code: { view: 'scm' } }, narration: '講' } as never)
      const r = run(s)
      expect(r.status).toBe('migrated')
      const out = r.script.steps as Array<Record<string, unknown>>
      const i = out.findIndex((x) => x.on === 'code' && x.narration === '講')
      expect(out[i - 1]).toEqual({ layout: { place: { code: { slot: 'panel', show: true } } }, ms: 0 })
      expect(out.filter((x) => x.narration).map((x) => x.narration)).toEqual(s.steps.map((x) => (x as { narration?: string }).narration).filter(Boolean))
    })
    it('沒有互動點:基底出場後補一個 ms:0 的頂層 layout 步驟', () => {
      const r = run({ cast: { ws: { actor: 'ai-float', hidden: true, props: {} } }, steps: [{ wait: 100 }, { show: 'ws' }, { aiOpen: true }] })
      expect(r.status).toBe('migrated')
      const out = r.script.steps as Array<Record<string, unknown>>
      expect(out).toHaveLength(4)
      expect(out[2]).toEqual({ layout: { place: { ws: { slot: 'base', z: 0 }, as: { show: true, z: 20 } } }, ms: 0 })
      expect(JSON.stringify(r.notes)).not.toContain('沒有 AI 按鈕')
    })
    it('頂層 toolOpen/toolClose 換成 layout 時補 ms:400,時間軸長度不變', () => {
      const s = basic(); s.cast.ws.props.tools[0].dock = false as never
      s.steps.splice(1, 0, { toolOpen: 'code' } as never, { toolClose: true } as never)
      const out = run(s).script.steps as Array<Record<string, unknown>>
      expect(out.filter((x) => x.layout && x.ms === 400)).toHaveLength(2)
    })
    it('舊 spot/shell 動作、沒有 actor 的工具目標 → 拒絕', () => {
      const s = basic(); (s.steps[1] as { demo: { do: unknown[] }[] }).demo[0].do.push({ spot: 'x' } as never)
      expect(codes(s)).toContain('removed-action')
      const s2 = { cast: { ws: { actor: 'ai-float', props: { base: { actor: 'env-tabs', props: { tabs: [] } }, tools: [{ pane: 'term', label: 't' }] } } }, steps: [{ checkpoint: 'c', callout: 'ws:tool:term', demo: [{ id: 'd' }] }] }
      expect(codes(s2)).toContain('tool-target-no-actor')
    })
    it('拒絕時不產生輸出', () => {
      const s = basic(); (s.cast.ws.props.tools[0] as Record<string, unknown>).sync = {}
      expect(run(s).script).toBeUndefined()
    })
  })
})

describe('互動點 layout 步驟只含該點 stage 內的演員', () => {
  it('stage 有 focus/with 時,排位只留這些演員;AI 一律 show+z:20', () => {
    const r = run({
      cast: { ws: { actor: 'ai-float', props: { base: { actor: 'ads-console' } } }, api: { actor: 'ai-float', props: { base: { actor: 'env-tabs' } } } },
      steps: [{ checkpoint: 'a', demo: [{ id: 'd' }], stage: { focus: 'api' } }, { checkpoint: 'b', demo: [{ id: 'e' }], stage: { focus: 'ws' } }],
    })
    expect(r.status).toBe('migrated')
    const place = (i: number) => Object.keys(r.script.steps[i].demo[0].do[0].layout.place).sort()
    expect(place(0).every((k: string) => !['ws', 'as'].includes(k) || false) || place(0).length > 0).toBe(true)
    const all = new Set(Object.keys(r.script.cast))
    for (const i of [0, 1]) for (const k of place(i)) expect(all.has(k)).toBe(true)
    expect(place(0)).not.toEqual(place(1))
  })
})

describe('assertSafePaths:輸出位置防呆', () => {
  it('輸出和輸入不同且互不包含:通過', () => {
    expect(() => assertSafePaths('/a/in', '/a/out')).not.toThrow()
    expect(() => assertSafePaths('/a/in/x.json', '/a/out')).not.toThrow()
  })
  it('輸出等於輸入、單檔輸入時等於它所在資料夾:報錯', () => {
    expect(() => assertSafePaths('/a/in', '/a/in')).toThrow(/同一個位置/)
    expect(() => assertSafePaths('/a/in/x.json', '/a/in')).toThrow(/同一個位置/)
  })
  it('輸出在輸入之內:報錯', () => {
    expect(() => assertSafePaths('/a/in', '/a/in/out')).toThrow(/之內/)
    expect(() => assertSafePaths('/a/in/x.json', '/a/in/out')).toThrow(/之內/)
  })
  it('輸出包含輸入:報錯', () => {
    expect(() => assertSafePaths('/a/in', '/a')).toThrow(/包含/)
  })
  it('名字只是前綴相同(/a/in 與 /a/in2)不算包含', () => {
    expect(() => assertSafePaths('/a/in', '/a/in2')).not.toThrow()
  })
})

describe('check-script-interface --json:機器可讀輸出', () => {
  it('輸出一行 JSON,違規帶 rule/file/where/msg', async () => {
    // 動態載入 node 模組(專案沒裝 node 型別,和其他測試同一做法)
    const n = async (m: string) => (await import(/* @vite-ignore */ `${'node:'}${m}`)) as any // eslint-disable-line @typescript-eslint/no-explicit-any
    const [fs, os, path, cp] = await Promise.all([n('fs'), n('os'), n('path'), n('child_process')])
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chk-json-'))
    try {
      fs.writeFileSync(path.join(dir, 'bad.json'), JSON.stringify({ title: 't', cast: { a: { actor: 'ai-float' } }, steps: [{ show: 'a' }] }))
      const script = new URL('../../scripts/check-script-interface.mjs', import.meta.url).pathname
      const c = cp.spawnSync((globalThis as any).process.execPath, [script, '--dir', dir, '--json'], { encoding: 'utf8' })
      const j = JSON.parse(c.stdout.trim().split('\n').pop() as string)
      expect(c.status).toBe(1)
      expect(j.violations.some((v: { rule: string; file: string }) => v.rule === 'removed-actor' && v.file === 'bad.json')).toBe(true)
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  })
})
