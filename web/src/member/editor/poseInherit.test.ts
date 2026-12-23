import { describe, expect, it } from 'vitest'
import { inheritedPose } from './poseInherit'

describe('inheritedPose', () => {
  const steps = [
    { show: 'board' },
    { pose: true, shift: [-0.5, 0], scale: 0.8, color: '#e07a5f' },
    { pose: true, on: 'other', scale: 3 },
    { pose: true, rotate: [0, 180, 0], camera: { az: 40 } },
    { pose: true, scale: 9 },
  ]
  const actorOf = (i: number) => (i === 2 ? 'other' : i === 0 ? 'board' : 'gem')
  it('累積同一個演員之前的姿態,別的演員不算', () => {
    const p = inheritedPose(steps, 4, 'gem', actorOf)
    expect(p.pos).toEqual([-0.5, 0])
    expect(p.scale).toBe(0.8)
    expect(p.rot).toEqual([0, 180, 0])
    expect(p.cam.az).toBe(40)
    expect(p.color).toBe('#e07a5f')
  })
  it('第一個 pose 步驟沿用起始姿態', () => {
    expect(inheritedPose(steps, 1, 'gem', actorOf).scale).toBe(1)
  })
  it('前面有不合格的步驟時略過,不丟錯', () => {
    expect(inheritedPose([{ pose: true, scale: -5 }, { pose: true }], 1, 'gem', () => 'gem').scale).toBe(1)
  })
})
