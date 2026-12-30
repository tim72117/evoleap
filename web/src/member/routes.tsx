import type { JSX } from 'react'
import { CoursesSection } from './CoursesSection'
import { EditorGate } from './editor/EditorGate'
import { KidsSection } from './KidsSection'
import { MemberLayout } from './MemberLayout'
import { PlannerSection } from './PlannerSection'
import { ProfileSection } from './ProfileSection'
import { VideosSection } from './VideosSection'
import { MEMBER_SECTIONS } from './sections'

// 會員空間:每個分頁一個路由,外框(登入檢查、問候、分頁列)都由 MemberLayout 處理。
// fullscreen 的分頁(影片編輯)不走 MemberLayout,由 FULLSCREEN_ELEMENTS 的元件自己處理登入檢查。
const ELEMENTS: Record<string, JSX.Element> = {
  account: <ProfileSection />,
  courses: <CoursesSection />,
  kids: <KidsSection />,
  planner: <PlannerSection />,
  videos: <VideosSection />,
}
const FULLSCREEN_ELEMENTS: Record<string, JSX.Element> = {
  editor: <EditorGate />,
}

export const memberRoutes: { path: string; element: JSX.Element }[] = MEMBER_SECTIONS.map((s) => ({
  path: s.path,
  element: s.fullscreen ? FULLSCREEN_ELEMENTS[s.id] : <MemberLayout section={s}>{ELEMENTS[s.id]}</MemberLayout>,
}))
