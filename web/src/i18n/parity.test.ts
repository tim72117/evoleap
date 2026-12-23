// zh 與 en 字典的鍵要一致(錯誤代碼是寬鬆 Record,型別擋不住,這裡補)。
import { describe, expect, it } from 'vitest'
import { zh } from './zh'
import { en } from './en'

const keys = (o: unknown, prefix = ''): string[] =>
  o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])) : []

describe('i18n 鍵一致', () => {
  it('errors、player、courses.list 兩語言鍵相同', () => {
    for (const part of ['errors', 'player'] as const) expect(keys(en[part]).sort()).toEqual(keys(zh[part]).sort())
    expect(keys(en.courses.list).sort()).toEqual(keys(zh.courses.list).sort())
    expect(keys(en.courses.overview).sort()).toEqual(keys(zh.courses.overview).sort())
  })
  it('新增的鍵都有字', () => {
    expect(zh.errors.codes.invalid_name && zh.errors.codes.not_found).toBeTruthy()
    expect(en.player.aiBusy && zh.player.aiBusy && zh.courses.overview.listEmpty && en.courses.overview.listEmpty).toBeTruthy()
  })
})
