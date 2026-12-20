import { describe, expect, it } from 'vitest'
// @ts-expect-error mjs 沒有型別
import { TOOL_ICON_NAMES as CHK_ICONS, TOOL_FIELDS as CHK_FIELDS, SLOTS as CHK_SLOTS, parsePlaceNames } from '../../scripts/lib/interfaceLists.mjs'
import { TOOL_ICON_NAMES, TOOL_FIELDS } from './stageToolbar'
import { SLOT_NAMES } from './stageLayout'
import { PLACES } from './place'
import placeSrc from './place.ts?raw'

// 介面檢查工具複製了幾份 ts 的名單(mjs 不能 import ts);ts 那邊一改,這裡就要失敗,不能讓檢查工具悄悄誤報
describe('check-script-interface 的名單和 ts 一致', () => {
  it('工具圖示、工具欄位、版位 slot', () => {
    expect([...CHK_ICONS].sort()).toEqual([...TOOL_ICON_NAMES].sort())
    expect([...CHK_FIELDS].sort()).toEqual([...TOOL_FIELDS].sort())
    expect([...CHK_SLOTS].sort()).toEqual([...SLOT_NAMES].sort())
  })
  it('語意位置名稱:解析 place.ts 的結果 = PLACES.landscape 的鍵', () => {
    expect([...parsePlaceNames(placeSrc)].sort()).toEqual(Object.keys(PLACES.landscape).sort())
  })
  it('place.ts 格式讀不出來時回傳 null(不丟錯)', () => {
    expect(parsePlaceNames('export const nothing = 1')).toBeNull()
  })
})
