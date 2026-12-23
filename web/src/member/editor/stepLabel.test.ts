import { describe, expect, it } from 'vitest'
import type { TimelineBlock } from './contract'
import { guessKind, kindAmong, stepKindOf, stepSummary } from './stepLabel'

const block = (index: number, kind: string): TimelineBlock => ({ id: `${index}:${kind}`, index, kind, actor: 'gem', start: 0, dur: 1, label: kind, step: {} })

describe('stepLabel', () => {
  // 後端把步驟存成 map,輸出按字母排序:camera、color、ease 排在 pose 前面
  const pose = { camera: { az: 40 }, color: '#e07a5f', ease: 'inOut', on: 'gem', pose: true, shift: [0.5, 0] }

  it('種類以舞台算出來的為準,不取第一個欄位', () => {
    expect(guessKind(pose)).toBe('camera')
    expect(stepKindOf(3, [block(3, 'pose')], pose)).toBe('pose')
  })
  it('沒有舞台結果時退回猜測', () => {
    expect(stepKindOf(3, [], pose)).toBe('camera')
  })
  it('演員有 kinds 時用 kinds 找', () => {
    expect(kindAmong(pose, ['pose'])).toBe('pose')
    expect(kindAmong({ tween: {}, ms: 5 }, ['draw', 'tween'])).toBe('tween')
  })
  it('摘要:布林動作列出動了哪些欄位,ease 不當主要內容', () => {
    expect(stepSummary('pose', pose)).toBe('pose · 移動＋換色＋鏡頭')
    expect(stepSummary('pose', { pose: true, ease: 'inOut' })).toBe('pose')
    expect(stepSummary('pose', { pose: true, rotate: [0, 180, 0], scale: 2, ease: 'out' })).toBe('pose · 轉動＋縮放')
  })
  it('摘要:字串與數字動作照舊', () => {
    expect(stepSummary('show', { show: 'gem' })).toBe('show:gem')
    expect(stepSummary('wait', { wait: 500 })).toBe('wait 500')
    expect(stepSummary('draw', { draw: [] })).toBe('draw')
  })
})
