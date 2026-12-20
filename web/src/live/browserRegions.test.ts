import { describe, expect, it } from 'vitest'
import { resolveBrowserScript, resolveBrowserSpec } from './browserRegions'
// check-script-interface.mjs 的同規則實作:兩邊的結果要一樣
// @ts-expect-error mjs 沒有型別
import { resolveBrowserScript as resolveInChecker } from '../../scripts/lib/browserRegions.mjs'

describe('resolveBrowserSpec', () => {
  it('region 對應到實際演員並拿掉 region', () => {
    expect(resolveBrowserSpec({ actor: 'browser', props: { region: 'tabs', tabs: [1] } })).toEqual({ actor: 'env-tabs', props: { tabs: [1] } })
    expect(resolveBrowserSpec({ actor: 'browser', props: { region: 'devtools', play: true } })).toEqual({ actor: 'devtools', props: { play: true } })
    expect(resolveBrowserSpec({ actor: 'browser', props: { region: 'console', agent: true } })).toEqual({ actor: 'ads-console', props: { agent: true } })
    expect(resolveBrowserSpec({ actor: 'browser', props: { region: 'page', url: 'x' } })).toEqual({ actor: 'browser', props: { url: 'x' } })
  })
  it('沒寫 region 或不是 browser 原樣回傳(同一個物件)', () => {
    const a = { actor: 'browser', props: { url: 'x' } }
    const b = { actor: 'ai-assistant', props: { region: 'tabs' } }
    expect(resolveBrowserSpec(a)).toBe(a)
    expect(resolveBrowserSpec(b)).toBe(b)
    const c = { actor: 'browser' }
    expect(resolveBrowserSpec(c)).toBe(c)
  })
  it('devtools 已併入 browser:直接寫 devtools 丟錯並教怎麼改', () => {
    expect(() => resolveBrowserSpec({ actor: 'devtools', props: { play: true } })).toThrow(/已經併入 browser.*region.*devtools/)
  })
  it('region 不認得就丟錯', () => {
    expect(() => resolveBrowserSpec({ actor: 'browser', props: { region: 'tab' } })).toThrow(/region/)
    expect(() => resolveBrowserSpec({ actor: 'browser', props: { region: ['tabs', 'devtools'] } })).toThrow(/region/)
  })
})

describe('resolveBrowserScript', () => {
  const script = {
    cast: {
      a: { actor: 'browser', props: { region: 'tabs', tabs: [] } },
      b: { actor: 'phone-frame', props: { actor: 'browser', props: { region: 'console' } } },
      c: { actor: 'phone-frame', props: { actor: 'browser', props: { region: 'page', url: 'u' } } },
      d: { actor: 'browser', props: { url: 'old' } },
    },
    steps: [{ on: 'a', go: 1 }],
  }
  it('cast 與內嵌的演員設定都改寫,其餘不動', () => {
    const out = resolveBrowserScript(script)
    expect(out.cast.a).toEqual({ actor: 'env-tabs', props: { tabs: [] } })
    expect(out.cast.b.props).toEqual({ actor: 'ads-console', props: {} })
    expect(out.cast.c.props).toEqual({ actor: 'browser', props: { url: 'u' } })
    expect(out.cast.d).toBe(script.cast.d)
    expect(out.steps).toBe(script.steps)
  })
  it('沒有用 region 的腳本原樣回傳,不複製', () => {
    const plain = { cast: { x: { actor: 'browser', props: { url: 'x' } } }, steps: [] }
    expect(resolveBrowserScript(plain)).toBe(plain)
  })
  it('cast 與內嵌的演員設定裡直接寫 devtools 都丟錯', () => {
    const bad = (cast: unknown) => ({ cast, steps: [] })
    expect(() => resolveBrowserScript(bad({ a: { actor: 'devtools' } }))).toThrow(/已經併入 browser/)
    expect(() => resolveBrowserScript(bad({ a: { actor: 'phone-frame', props: { actor: 'browser', props: { items: [{ actor: 'devtools' }] } } } }))).toThrow(/已經併入 browser/)
    expect(() => resolveInChecker(bad({ a: { actor: 'phone-frame', props: { actor: 'devtools' } } }))).toThrow(/已經併入 browser/)
  })
  it('腳本檢查工具的實作和這裡一致', () => {
    expect(resolveInChecker(script)).toEqual(resolveBrowserScript(script))
  })
})
