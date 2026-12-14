import { describe, expect, it } from 'vitest'
import { userSeesAds } from '../courses/lessonAds'
import type { User } from './api'
import { roleLabel, SIMULATED_ROLES } from './simulationRoles'

const base: User = { id: 'u', email: 'a@example.com', name: 'A', createdAt: '2026-11-10T00:00:00Z' }

describe('模擬身分', () => {
  it('膠囊依序是本人、訪客、註冊會員、兒童模式', () => {
    expect(SIMULATED_ROLES.map((r) => r.id)).toEqual(['admin', 'guest', 'member', 'kids'])
    expect(roleLabel('member')).toBe('註冊會員')
  })

  it('模擬出來的使用者(AuthContext 的規則:不是管理員,只有註冊會員會看到廣告', () => {
    const member = { ...base, isAdmin: false }
    expect(userSeesAds(null)).toBe(false) // 訪客
    expect(userSeesAds(member)).toBe(true)
    expect(userSeesAds({ ...base, isAdmin: true })).toBe(false) // 管理員本人不看廣告
  })
})
