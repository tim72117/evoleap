import { describe, expect, it } from 'vitest'
import { FACE_YAW, blinkAt, buddyPose } from './buddy'

describe('skill-agent 的角色姿勢', () => {
  it('同樣的參數算出同樣的姿勢(畫面只由參數決定)', () => {
    const f = { t: 1234, mood: 'think' as const, look: { x: 0.3, y: -0.2 }, pulse: 0.4 }
    expect(buddyPose(f)).toEqual(buddyPose({ ...f }))
  })

  it('idle:微笑、眼睛不彎、嘴不張', () => {
    const p = buddyPose({ t: 0 })
    expect(p.smile).toBeGreaterThan(0.4)
    expect(p.eyeArc).toBe(0)
    expect(p.open).toBe(0)
    expect(p.grin).toBe(0)
    expect(p.halo).toBe(0)
    // 右手舉著揮、星星微亮(淡藍,不帶金色)
    expect(p.wave).toBe(1)
    expect(p.antennaGlow).toBeGreaterThan(0.1)
    expect(p.antennaGlow).toBeLessThan(0.4)
    expect(p.starWarm).toBe(0)
  })

  it('think:眼睛往右上看、歪頭、嘴變成小 o、手放下、星星比待機亮', () => {
    const idle = buddyPose({ t: 0 })
    const p = buddyPose({ t: 0, mood: 'think' })
    expect(p.pupilY).toBeGreaterThan(0.5)
    expect(p.pupilX).toBeGreaterThan(0.2)
    expect(p.headRoll).toBeGreaterThan(idle.headRoll + 0.1)
    expect(p.wave).toBe(0)
    expect(p.armLift).toBe(0)
    expect(p.open).toBeGreaterThan(0.6)
    expect(p.antennaGlow).toBeGreaterThan(idle.antennaGlow)
  })

  it('happy:眼睛彎成弧、張嘴笑、會跳', () => {
    const p = buddyPose({ t: 185, mood: 'happy' })
    expect(p.eyeArc).toBe(1)
    expect(p.grin).toBe(1)
    expect(p.armLift).toBe(1)
    expect(p.y).toBeGreaterThan(buddyPose({ t: 185 }).y)
  })

  it('absorb:跟著 pulse 鼓起來再彈回,pulse 是 0 時和 idle 一樣', () => {
    expect(buddyPose({ t: 500, mood: 'absorb', pulse: 0 })).toEqual(buddyPose({ t: 500 }))
    const p = buddyPose({ t: 500, mood: 'absorb', pulse: 1 })
    expect(p.scale).toBeGreaterThan(1.05)
    expect(p.antennaGlow).toBe(1)
    expect(p.starWarm).toBe(1)
    expect(p.eyeSize).toBeGreaterThan(1.1)
    expect(p.open).toBe(1)
    expect(p.halo).toBe(1)
  })

  it('amount 從 0 到 1 漸漸換表情;超出範圍的參數會被夾住', () => {
    expect(buddyPose({ t: 0, mood: 'happy', amount: 0 })).toEqual(buddyPose({ t: 0 }))
    expect(buddyPose({ t: 0, mood: 'happy', amount: 0.4 }).eyeArc).toBeCloseTo(0.4)
    const p = buddyPose({ t: 0, look: { x: 9, y: -9 }, pulse: 7 })
    expect(p.pupilX).toBe(1)
    expect(p.pupilY).toBe(-1)
    expect(p.halo).toBe(1)
  })

  it('walk 沒給、或 speed 與 face 都是 0:姿勢和站著完全一樣', () => {
    for (const t of [0, 777, 5000]) {
      for (const phase of [0, 1.3, 2.4, 4, 9.9]) {
        expect(buddyPose({ t, walk: { phase, speed: 0, face: 0 } })).toEqual(buddyPose({ t }))
        expect(buddyPose({ t, mood: 'think', walk: { phase, speed: 0, face: 0 } })).toEqual(buddyPose({ t, mood: 'think' }))
      }
    }
    const p = buddyPose({ t: 0 })
    expect(p.yaw).toBe(0)
    expect(p.bodyBob).toBe(0)
    expect(p.footLift).toEqual([0, 0])
    expect(p.footSwing).toEqual([0, 0])
    expect(p.armStride).toBe(0)
  })

  it('走路:左右腳交替抬起、往前跨;撐地的腳貼地', () => {
    const w = (phase: number) => buddyPose({ t: 0, walk: { phase, speed: 1, face: 1 } })
    // phase 0:−x 側的腳抬到最高、正經過身體下方;另一隻踩在地上
    expect(w(0).footLift[0]).toBeGreaterThan(0.15)
    expect(w(0).footLift[1]).toBe(0)
    expect(w(Math.PI).footLift[0]).toBe(0)
    expect(w(Math.PI).footLift[1]).toBeGreaterThan(0.15)
    // 抬起的腳是往前移動的:落地時(phase π/2)在最前面,另一隻在最後面
    expect(w(Math.PI / 2).footSwing[0]).toBeGreaterThan(0.25)
    expect(w(Math.PI / 2).footSwing[1]).toBeLessThan(-0.25)
    expect(w(Math.PI / 2).footLift[0]).toBeCloseTo(0)
    expect(w(Math.PI / 2).footLift[1]).toBeCloseTo(0)
    // 在後面的腳腳尖朝下(踮著)
    expect(w(Math.PI / 2).footPitch[1]).toBeGreaterThan(0)
    // 手和同側的腳相反:−x 側的腳在前時,−x 側的手往後
    expect(w(Math.PI / 2).armStride).toBeGreaterThan(0.3)
    expect(w((3 * Math.PI) / 2).armStride).toBeLessThan(-0.3)
  })

  it('走路:每一步彈一次、落地壓扁、往撐地的腳搖擺、揮著的手放下、天線往後拖', () => {
    const w = (phase: number, speed = 1) => buddyPose({ t: 0, walk: { phase, speed, face: 0 } })
    const idle = buddyPose({ t: 0 })
    // 一個週期(2π)彈兩次:腳經過身體下方時最高,落地時回到 0
    expect(w(0).bodyBob).toBeGreaterThan(0.06)
    expect(w(Math.PI).bodyBob).toBeCloseTo(w(0).bodyBob)
    expect(w(Math.PI / 2).bodyBob).toBeCloseTo(0)
    expect(w(Math.PI / 2).stretch).toBeLessThan(idle.stretch - 0.03)
    expect(w(0).stretch).toBeGreaterThan(w(Math.PI / 2).stretch)
    // −x 側的腳抬起時,身體往 +x 側(撐地的腳)挪、往那邊歪
    expect(w(0).swayX).toBeGreaterThan(0.04)
    expect(w(Math.PI).swayX).toBeLessThan(-0.04)
    expect(w(0).headRoll).toBeLessThan(idle.headRoll - 0.05)
    expect(w(Math.PI).headRoll).toBeGreaterThan(idle.headRoll + 0.05)
    expect(w(1).wave).toBe(0)
    expect(w(1, 0.5).wave).toBeCloseTo(0.5)
    expect(w(0).antennaLean).toBeLessThan(0)
    // 天線比身體慢一拍:身體歪到底(phase 0)時天線還沒到底
    expect(Math.abs(w(1.1).antennaSway - idle.antennaSway)).toBeGreaterThan(Math.abs(w(0).antennaSway - idle.antennaSway))
    // 幅度跟著 speed
    expect(w(0, 0.5).bodyBob).toBeCloseTo(w(0).bodyBob / 2)
  })

  it('面向:整隻繞垂直軸轉(約 36°),站著也可以轉;超出範圍會被夾住', () => {
    expect(buddyPose({ t: 0, walk: { phase: 0, speed: 1, face: 1 } }).yaw).toBeCloseTo(FACE_YAW)
    expect(buddyPose({ t: 0, walk: { phase: 0, speed: 0, face: -1 } }).yaw).toBeCloseTo(-FACE_YAW)
    expect(buddyPose({ t: 0, walk: { phase: 0, speed: 0, face: 0.5 } }).yaw).toBeCloseTo(FACE_YAW / 2)
    const p = buddyPose({ t: 0, walk: { phase: NaN, speed: 9, face: -9 } })
    expect(p.yaw).toBeCloseTo(-FACE_YAW)
    expect(p.bodyBob).toBeGreaterThan(0)
    expect(FACE_YAW).toBeGreaterThan(0.6)
    expect(FACE_YAW).toBeLessThan(0.88)
  })

  it('走路可以和表情疊加:邊走邊想、邊走邊吸收(一樣會鼓起來)', () => {
    const walk = { phase: 0.7, speed: 1, face: 1 }
    const think = buddyPose({ t: 0, mood: 'think', walk })
    expect(think.open).toBeGreaterThan(0.6)
    expect(think.footLift[0]).toBeGreaterThan(0)
    const gulp = buddyPose({ t: 0, mood: 'absorb', pulse: 1, walk })
    expect(gulp.scale).toBeGreaterThan(1.05)
    expect(gulp.halo).toBe(1)
    expect(gulp.yaw).toBeCloseTo(FACE_YAW)
    expect(gulp.bodyBob).toBeGreaterThan(0)
  })

  it('眨眼:大部分時間張開,眨的那一下閉上', () => {
    expect(blinkAt(0)).toBe(1)
    expect(blinkAt(2600)).toBe(0)
    expect(blinkAt(3400 + 2900)).toBe(0) // 這一輪連眨兩下
    expect(blinkAt(2900)).toBe(1)
  })
})
