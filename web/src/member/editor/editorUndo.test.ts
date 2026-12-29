import { beforeEach, describe, expect, it, vi } from 'vitest'
import { editorStore } from './editorStore'

const sent: any[] = []
vi.mock('./liveDoc', async (orig) => ({ ...(await orig<object>()), commitScript: async (d: unknown) => void sent.push(JSON.parse(JSON.stringify(d))) }))

const recv = (v: number, script: unknown) => editorStore.receiveScript(v, script as never, {})

describe('復原不蓋掉別處的修改', () => {
  beforeEach(() => {
    editorStore.reset()
    sent.length = 0
    recv(1, { title: 'a', cast: {}, steps: [] })
  })
  it('自己改的可以復原、重做,新增的頂層欄位會拿掉', async () => {
    await editorStore.edit((d) => void Object.assign(d, { extra: 1 }))
    await editorStore.undo()
    expect(sent.at(-1)).toEqual({ title: 'a', cast: {}, steps: [] })
    await editorStore.redo()
    expect(sent.at(-1).extra).toBe(1)
  })
  it('之後 MCP 改過就不蓋回去', async () => {
    await editorStore.edit((d) => void Object.assign(d, { title: 'b' }))
    recv(2, { title: 'b', cast: {}, steps: [{ card: 'mcp' }] })
    await editorStore.undo()
    expect(sent).toHaveLength(1)
    expect(editorStore.get().canUndo).toBe(false)
    expect(editorStore.get().saveError).toContain('別處')
  })
  it('沒有改動不送出、不清掉重做', async () => {
    await editorStore.edit((d) => void Object.assign(d, { title: 'b' }))
    await editorStore.undo()
    const n = sent.length
    await editorStore.edit(() => {})
    expect(sent).toHaveLength(n)
    expect(editorStore.get().canRedo).toBe(true)
  })
})
