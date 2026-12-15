import { describe, expect, it, vi } from 'vitest'
import { allowedUrl, API_VERSION, loadRemoteSites, pickModule, type Loader } from './siteModules'

const origin = 'http://localhost:5190'
const entry = (version: string, apiVersion = API_VERSION) => ({ name: 'a', version, url: `/local/site-modules/a-${version}.js`, apiVersion })
const manifest = { modules: [entry('1'), entry('2'), entry('3', API_VERSION + 1)] }
const good = { apiVersion: API_VERSION, name: 'a', title: 't', html: '<p>x</p>', css: '', js: '' }
const loader = (over: Partial<Loader> = {}): Loader => ({ origin, fetchJson: async () => manifest, importModule: async () => good, ...over })

describe('遠端網頁模組', () => {
  it('沒釘版本用最新的相容版;釘了只認那一版', () => {
    expect(pickModule(manifest, 'a')?.version).toBe('2')
    expect(pickModule(manifest, 'a', '1')?.version).toBe('1')
    expect(pickModule(manifest, 'a', '3')).toBeNull()
    expect(pickModule(manifest, 'b')).toBeNull()
    expect(pickModule('<!doctype html>', 'a')).toBeNull()
  })

  it('只允許自己來源的模組資料夾', () => {
    expect(allowedUrl('/local/site-modules/a.js', origin)).toBe(`${origin}/local/site-modules/a.js`)
    for (const bad of ['https://evil.test/local/site-modules/a.js', '//evil.test/local/site-modules/a.js', '/local/site-modules/../a.js', '/assets/a.js', 'data:text/javascript,1']) {
      expect(allowedUrl(bad, origin), bad).toBeNull()
    }
  })

  it('載到就回傳內容', async () => {
    const got = await loadRemoteSites(['a', 'b'], {}, loader())
    expect([...got.keys()]).toEqual(['a'])
    expect(got.get('a')?.url).toBe(`${origin}/local/site-modules/a-2.js`)
  })

  it('沒清單、載入失敗、內容不相容都不丟錯,讓呼叫端用內建版', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fail = async () => {
      throw new Error('x')
    }
    for (const over of [{ fetchJson: fail }, { importModule: fail }, { importModule: async () => ({ ...good, apiVersion: 99 }) }]) {
      expect((await loadRemoteSites(['a'], {}, loader(over))).size).toBe(0)
    }
    warn.mockRestore()
  })
})
