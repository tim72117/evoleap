// 首頁的分類標籤:每個分類收哪些主題(主題 id,內容在資料庫)。一個主題可以屬於多個分類;
// 沒列到的主題只出現在「全部」。標籤文字在 i18n 的 home.home.categories。

export const CATEGORIES = {
  build: ['software', 'web', 'ai-apps'],
  ship: ['launch', 'monetize', 'profit'],
  kids: ['kids', 'print3d'],
  tools: ['claude-code', 'life-data'],
} as const

export type CategoryId = keyof typeof CATEGORIES

/** 網址上的 ?cat= 不是認得的分類時當作沒選(全部) */
export const categoryOf = (value: string | null): CategoryId | null => (value && Object.hasOwn(CATEGORIES, value) ? (value as CategoryId) : null)

export const inCategory = (category: CategoryId | null, topicId: string): boolean => !category || (CATEGORIES[category] as readonly string[]).includes(topicId)
