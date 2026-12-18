import type { ComponentType, ReactNode } from 'react'

// 封面元件目錄:一堂課一個檔案,檔名 = 卡片的 seed。
//   covers/<課程id>/<課id>.tsx   → 該課封面(例:covers/launch/1-1.tsx)
//   covers/<課程id>.tsx          → 整門課「規劃中」卡片的封面
// 檔案 default export 一個元件,收 CoverProps,務必把 children 渲染進封面(狀態標籤在裡面)。
// 沒有檔案的課照舊用自動產生的海報(PosterCover)。範例與寫法見 covers/README.md。
export type CoverProps = { id: string; title: string; seoTitle?: string; summary?: string; mark?: string; children?: ReactNode }

const mods = import.meta.glob<{ default: ComponentType<CoverProps> }>('./**/*.tsx', { eager: true })

const registry: Record<string, ComponentType<CoverProps>> = {}
for (const [path, m] of Object.entries(mods)) {
  registry[path.replace(/^\.\//, '').replace(/\.tsx$/, '')] = m.default
}

export function coverFor(seed: string): ComponentType<CoverProps> | undefined {
  return registry[seed]
}
