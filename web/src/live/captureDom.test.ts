import { describe, expect, it } from 'vitest'
import { childNodesOf, fitSize, isCapturableAsset, parseScope } from './captureDom'

describe('parseScope', () => {
  it('省略與 svg 都是 svg', () => {
    expect(parseScope(undefined)).toEqual({ kind: 'svg' })
    expect(parseScope('')).toEqual({ kind: 'svg' })
    expect(parseScope('svg')).toEqual({ kind: 'svg' })
  })
  it('stage 與 actor:<代號>', () => {
    expect(parseScope('stage')).toEqual({ kind: 'stage' })
    expect(parseScope('actor:b')).toEqual({ kind: 'actor', id: 'b' })
    expect(parseScope(' actor:my-b_2 ')).toEqual({ kind: 'actor', id: 'my-b_2' })
  })
  it('不合法的範圍回說明', () => {
    expect(parseScope('actor:')).toHaveProperty('error')
    expect(parseScope('actor:a b')).toHaveProperty('error')
    expect(parseScope('page')).toHaveProperty('error')
  })
})

describe('fitSize', () => {
  it('長邊超過 1280 等比縮小', () => {
    expect(fitSize(1920, 1080)).toMatchObject({ width: 1280, height: 720 })
    expect(fitSize(1000, 2560)).toMatchObject({ width: 500, height: 1280 })
  })
  it('小圖不放大、至少 1', () => {
    expect(fitSize(800, 600)).toMatchObject({ width: 800, height: 600, scale: 1 })
    expect(fitSize(0.2, 0.2)).toMatchObject({ width: 1, height: 1 })
  })
})

describe('isCapturableAsset', () => {
  const o = 'https://app.example.com'
  it('data:/blob: 可抓', () => {
    expect(isCapturableAsset('data:image/png;base64,AAAA', o)).toBe(true)
    expect(isCapturableAsset('blob:https://app.example.com/1234', o)).toBe(true)
  })
  it('同源靜態資源與圖片副檔名可抓', () => {
    expect(isCapturableAsset(`${o}/assets/a.js`, o)).toBe(true)
    expect(isCapturableAsset('/art/x/y', o)).toBe(true)
    expect(isCapturableAsset('/brand/logo.svg', o)).toBe(true)
    expect(isCapturableAsset('/local/foo', o)).toBe(true)
    expect(isCapturableAsset('/src/assets/p.png', o)).toBe(true)
    expect(isCapturableAsset('/uploads/photo.JPG?x=1', o)).toBe(true)
  })
  it('/api/ 底下一律不抓(即使副檔名是圖片)', () => {
    expect(isCapturableAsset('/api/me', o)).toBe(false)
    expect(isCapturableAsset('/api/files/a.png', o)).toBe(false)
    expect(isCapturableAsset(`${o}/api/live/script`, o)).toBe(false)
    expect(isCapturableAsset('/assets/../api/me', o)).toBe(false)
  })
  it('跨來源、非圖片的其他路徑、壞網址不抓', () => {
    expect(isCapturableAsset('https://evil.example.com/a.png', o)).toBe(false)
    expect(isCapturableAsset('/admin/export', o)).toBe(false)
    expect(isCapturableAsset('http://[bad', o)).toBe(false)
  })
})

describe('childNodesOf', () => {
  // vitest 為 node 環境(沒有 DOM):用最小的假元素測選子節點的邏輯
  const fake = (light: string[], shadow?: string[]) => ({ childNodes: light, shadowRoot: shadow ? { childNodes: shadow } : null }) as unknown as Element
  it('沒有 shadow root 取 light DOM 子節點', () => {
    expect(childNodesOf(fake(['a', 'b']))).toEqual(['a', 'b'])
  })
  it('有 open shadow root 時用 shadow 內容取代 light DOM', () => {
    expect(childNodesOf(fake(['light'], ['s1', 's2', 's3']))).toEqual(['s1', 's2', 's3'])
  })
})
