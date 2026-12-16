import { createContext, type ReactNode } from 'react'

/** 單課頁右上角(主題膠囊旁)要多放的東西:管理員的「已發布 / 草稿」切換由 LessonGate 放進來,播放頁照著畫 */
export const DraftSlot = createContext<ReactNode>(null)
