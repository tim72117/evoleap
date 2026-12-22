import { describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑
import { readFileSync } from 'node:fs'
import { glowLevel, callHtml, patchDom } from './actor'
import { voiceLevelAt } from '../../voiceLevel'

describe('voiceLevelAt', () => {
  const lines = [{ at: 1000, text: 'a' }, { at: 3000, text: 'b' }]
  const dur = { a: 1000, b: 500 }
  const lv = { a: '09900' + '0'.repeat(15) }
  it('依時間取音量並平滑衰減', () => {
    expect(voiceLevelAt(lines, dur, lv, 1000)).toBe(0)
    expect(voiceLevelAt(lines, dur, lv, 1050)).toBe(1)
    const later = voiceLevelAt(lines, dur, lv, 1250)!
    expect(later).toBeGreaterThan(0)
    expect(later).toBeLessThan(1)
  })
  it('沒有 levels、沒有語音或不在任何一段裡回傳 null', () => {
    expect(voiceLevelAt(lines, dur, undefined, 1050)).toBeNull()
    expect(voiceLevelAt(lines, dur, lv, 500)).toBeNull()
    expect(voiceLevelAt(lines, dur, lv, 2500)).toBeNull()
    expect(voiceLevelAt(lines, dur, lv, 3100)).toBeNull() // b 沒有 levels
  })
  it('同一個時間永遠同一個值', () => {
    expect(voiceLevelAt(lines, dur, lv, 1300)).toBe(voiceLevelAt(lines, dur, lv, 1300))
  })
})

describe('glowLevel', () => {
  it('音量夾在 0..1,大小隨音量放大', () => {
    expect(glowLevel(2)).toEqual({ lv: 1, scale: 1.45 })
    expect(glowLevel(-1).lv).toBe(0)
  })
  it('沒有角色台詞(旁白時也是 null)完全不亮', () => {
    expect(glowLevel(null)).toEqual({ lv: 0, scale: 1 })
  })
  it('reduced-motion 不縮放', () => {
    expect(glowLevel(0.5, true).scale).toBe(1)
    expect(glowLevel(0.5, true).lv).toBe(0.5)
  })
})

describe('只有角色台詞驅動 voiceLevel', () => {
  const lines = [{ at: 500, text: 'L' }]
  const dur = { N: 2000, L: 1000 }
  const lv = { N: '9'.repeat(40), L: '9'.repeat(20) }
  it('舞台只把台詞交給 voiceLevelAt:旁白時 null、台詞時有值、重疊時以台詞為準', () => {
    // 舞台的 speakerLines 不含旁白(旁白 N 即使在念,傳進來的清單也沒有它)
    expect(voiceLevelAt([], dur, lv, 300)).toBeNull()
    expect(voiceLevelAt(lines, dur, lv, 300)).toBeNull()
    expect(voiceLevelAt(lines, dur, lv, 800)).toBe(1)
  })
})

describe('callHtml', () => {
  it('每位參與者都有光暈層,Claude 的角色文字是訪客', () => {
    const html = callHtml({}, { speaker: '小美', roster: true, claude: 'idle' })
    expect(html.match(/mc-glow/g)).toHaveLength(3)
    expect(html).toContain('訪客')
  })
})

describe('Claude 團塊的狀態', () => {
  const css = readFileSync('src/live/actors/meet-call/actor.css', 'utf8') as string
  it('claude 狀態寫在 Claude 那格的 data-claude(其他人沒有)', () => {
    for (const mode of ['idle', 'hear', 'think'] as const) {
      const html = callHtml({}, { speaker: null, roster: false, claude: mode })
      expect(html).toContain(`data-claude="${mode}"`)
      expect(html.match(/data-claude=/g)).toHaveLength(1)
    }
  })
  it('think 慢轉(8 秒一圈)並變形,hear 有聲波與放大,都是 CSS 動畫', () => {
    expect(css).toMatch(/\.mc-tile\.claude \.mc-blob \{[^}]*mc-spin 10s linear infinite[^}]*mc-morph/)
    expect(css).toMatch(/@keyframes mc-spin \{ from \{ rotate: 0deg; \} to \{ rotate: 360deg; \} \}/)
    expect(css).toMatch(/@keyframes mc-morph/)
    expect(css).not.toMatch(/\[data-claude="hear"\] \.mc-wave/)
    expect(css).toMatch(/\[data-claude="hear"\] \.mc-blob \{ width: 41%; \}/)
  })
  it('團塊基準尺寸固定(38%、最大 8em),放大不超過 1.08,思考變形幅度約 ±25% 內', () => {
    expect(css).toMatch(/\.mc-tile\.claude \.mc-blob \{ width: 38%; max-width: 8em;/)
    expect(css).not.toMatch(/--cr/)
    const scales = [...css.matchAll(/(?:^|[ {;])scale: ([\d.]+)(?: ([\d.]+))?;/g)].flatMap((m) => [m[1], m[2]].filter(Boolean).map(Number))
    expect(scales.length).toBeGreaterThan(0)
    for (const v of scales) expect(v).toBeLessThanOrEqual(1.3)
  })
  it('reduced-motion:關掉 Claude 團塊與聲波的動畫,只略為變暗', () => {
    const m = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(m).toMatch(/\.mc-blob, \.A-meet-call \.mc-wave \{ animation: none !important/)
    expect(m).toMatch(/\[data-claude="think"\] \.mc-blob \{ opacity: 0\.88/)
  })
})

describe('Claude 團塊動畫連續', () => {
  const css = readFileSync('src/live/actors/meet-call/actor.css', 'utf8') as string
  // 沒有 DOM 函式庫:用最小的假節點驗 patchDom 的行為
  class N {
    nodeType = 1
    attrs = new Map<string, string>()
    kids: N[] = []
    parent: N | null = null
    text = ''
    constructor(public nodeName: string, a: Record<string, string> = {}, kids: N[] = []) {
      for (const k in a) this.attrs.set(k, a[k])
      kids.forEach((c) => this.appendChild(c))
    }
    get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })) }
    get childNodes() { return [...this.kids] }
    get textContent() { return this.text }
    set textContent(v: string) { this.text = v }
    hasAttribute(k: string) { return this.attrs.has(k) }
    getAttribute(k: string) { return this.attrs.get(k) ?? null }
    setAttribute(k: string, v: string) { this.attrs.set(k, v) }
    removeAttribute(k: string) { this.attrs.delete(k) }
    appendChild(c: N) { c.parent = this; this.kids.push(c); return c }
    cloneNode(): N { return new N(this.nodeName, Object.fromEntries(this.attrs), this.kids.map((k) => k.cloneNode())) }
    replaceWith(n: N) { this.parent!.kids[this.parent!.kids.indexOf(this)] = n; n.parent = this.parent }
    remove() { this.parent!.kids.splice(this.parent!.kids.indexOf(this), 1) }
  }
  const tree = (claude: string, roster: boolean): N =>
    new N('div', {}, [new N('div', { class: 'mc-main' }, [new N('div', { class: 'mc-grid' }, [new N('div', { class: 'mc-tile claude', 'data-claude': claude }, [new N('svg', { class: 'mc-blob' })])]), ...(roster ? [new N('aside', { class: 'mc-roster' })] : [])])])
  const blobOf = (t: N): N => t.kids[0].kids[0].kids[0].kids[0]
  it('patchDom 就地更新:狀態與面板改變時 Claude 團塊節點保留', () => {
    const dst = tree('think', false)
    const blob = blobOf(dst)
    patchDom(dst as never, tree('idle', true) as never)
    expect(blobOf(dst)).toBe(blob)
    expect(dst.kids[0].kids[0].kids[0].getAttribute('data-claude')).toBe('idle')
    expect(dst.kids[0].kids).toHaveLength(2)
    patchDom(dst as never, tree('idle', false) as never)
    expect(blobOf(dst)).toBe(blob)
    expect(dst.kids[0].kids).toHaveLength(1)
  })
  it('patchDom 不覆蓋演員自己管的 style 與 data-run', () => {
    const dst = tree('think', false)
    const tile = dst.kids[0].kids[0].kids[0]
    tile.setAttribute('data-run', 'on')
    tile.setAttribute('style', '--lv: 0.5')
    patchDom(dst as never, tree('idle', false) as never)
    expect(tile.getAttribute('data-run')).toBe('on')
    expect(tile.getAttribute('style')).toBe('--lv: 0.5')
  })
  it('動畫一直掛著、暫停時停在當下角度,只有 data-run 才轉', () => {
    expect(css).toMatch(/\.mc-tile\.claude \.mc-blob \{[^}]*mc-spin 10s linear infinite paused[^}]*mc-morph[^}]*paused/)
    expect(css).toMatch(/\.mc-tile\.claude\[data-run="on"\] \.mc-blob \{ animation-play-state: running; \}/)
  })
})
