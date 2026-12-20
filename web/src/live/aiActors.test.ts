import { describe, expect, it } from 'vitest'
import checker from '../../scripts/check-script-interface.mjs?raw'
import { isAiActor, REMOVED_ACTORS } from './aiActors'

describe('aiActors', () => {
  it('只認 ai-assistant,已移除的 ai-float 不算', () => {
    expect(isAiActor('ai-assistant')).toBe(true)
    expect(isAiActor('ai-float')).toBe(false)
  })
  it('已移除的演員有明確的取代說明,檢查工具的清單和這裡一致', () => {
    expect(REMOVED_ACTORS['ai-float']).toMatch(/ai-assistant/)
    expect(checker).toContain(REMOVED_ACTORS['ai-float'])
  })
})
