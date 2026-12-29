// 雙足骨架的約定:動作只認「身體位置(role)」與「表情名稱」,角色用自己的部件名對應過來。
// 距離一律用腿長換算:下面各動作的 px 常數是以 REF_LEG 的角色調的,乘上 u = 腿長 / REF_LEG。
import type { Character, Pose } from './types.ts'

export const ROLES = ['pelvis', 'chest', 'head', 'armNear', 'forearmNear', 'handNear', 'armFar', 'forearmFar', 'handFar', 'thighNear', 'shinNear', 'footNear', 'thighFar', 'shinFar', 'footFar', 'eyes', 'mouth', 'brows'] as const
export type Role = (typeof ROLES)[number]
const OPTIONAL: Role[] = ['eyes', 'mouth', 'brows']

/** 沒寫 roles 時用的標準部件名 */
export const DEFAULT_ROLES: Record<Role, string> = {
  pelvis: 'hips', chest: 'torso', head: 'head',
  armNear: 'arm_front', forearmNear: 'forearm_front', handNear: 'hand_front',
  armFar: 'arm_back', forearmFar: 'forearm_back', handFar: 'hand_back',
  thighNear: 'thigh_front', shinNear: 'shin_front', footNear: 'foot_front',
  thighFar: 'thigh_back', shinFar: 'shin_back', footFar: 'foot_back',
  eyes: 'eyes', mouth: 'mouth', brows: 'brows',
}

export type Face = Partial<Record<'eyes' | 'mouth' | 'brows', string>>
export const EXPRESSIONS = {
  blink: { eyes: 'closed' },
  happy: { eyes: 'happy' },
  joy: { eyes: 'happy', mouth: 'open' },
  surprised: { eyes: 'wide', mouth: 'wide', brows: 'up' },
  angry: { mouth: 'frown', brows: 'angry' },
  sad: { eyes: 'closed', mouth: 'frown', brows: 'sad' },
  unsure: { mouth: 'closed', brows: 'up' },
} satisfies Record<string, Face>
export type Expression = keyof typeof EXPRESSIONS

export const partId = (c: Character, role: Role): string => c.roles?.[role] ?? DEFAULT_ROLES[role]
const isRole = (k: string): k is Role => (ROLES as readonly string[]).includes(k)

/** 用 role 寫的姿勢 → 這個角色的部件名;不是 role 的 key 當部件名照用 */
export function resolve(c: Character, pose: Pose): Pose {
  return Object.fromEntries(Object.entries(pose).map(([k, v]) => [isRole(k) && !c.parts.some((p) => p.id === k) ? partId(c, k) : k, v]))
}
/** head 這種名字同時是 role 和部件名:role 對應到別的部件時以對應為準 */
export const keyToPart = (c: Character, k: string): string => (isRole(k) && c.roles?.[k] ? c.roles[k]! : c.parts.some((p) => p.id === k) ? k : isRole(k) ? partId(c, k) : k)

export function face(c: Character, name: Expression): Pose {
  const f: Face = { ...EXPRESSIONS[name], ...c.expressions?.[name] }
  return Object.fromEntries(Object.entries(f).map(([role, variant]) => [partId(c, role as Role), { variant }]))
}

export const REF_LEG = 184
export interface Metrics {
  leg: number
  u: number
  /** 站直時腳踝離地高度 */
  ankle: number
}
export function metrics(c: Character): Metrics {
  const at = (role: Role) => c.parts.find((p) => p.id === partId(c, role))!.at
  const leg = Math.hypot(...at('shinNear')) + Math.hypot(...at('footNear'))
  return { leg, u: leg / REF_LEG, ankle: -(at('pelvis')[1] + at('thighNear')[1] + leg) }
}

/** 角色合約:缺必要部位回傳 errors,表情指到不存在的替換件回傳 warns */
export function contract(c: Character): { errors: string[]; warns: string[] } {
  const errors: string[] = []
  const warns: string[] = []
  for (const p of c.parts) if (p.parent && !c.parts.some((q) => q.id === p.parent)) errors.push(`部件「${p.id}」的 parent「${p.parent}」不存在`)
  for (const role of ROLES) {
    const part = c.parts.find((p) => p.id === partId(c, role))
    if (!part) {
      if (!OPTIONAL.includes(role)) errors.push(`缺身體位置「${role}」(找不到部件 ${partId(c, role)})`)
      continue
    }
    if (role !== 'eyes' && role !== 'mouth' && role !== 'brows') continue
    for (const name of Object.keys(EXPRESSIONS) as Expression[]) {
      const v = ({ ...EXPRESSIONS[name], ...c.expressions?.[name] } as Face)[role]
      if (v && !part.variants?.[v]) warns.push(`表情 ${name} 需要 ${part.id} 的替換件「${v}」,沒有時用預設`)
    }
  }
  return { errors, warns }
}
