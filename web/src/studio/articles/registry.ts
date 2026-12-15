// 研發基地「文件」頁的目錄資料。研究與構想類的文件放在 omixor 文件庫,這裡只留跟著程式維護的說明。
// 新增文件:在這裡登記 meta、在 docs/registry.ts 登記內容。
// 順序即 /docs 列表與文章底部「上一篇/下一篇」的順序。

export type ArticleCategory = 'course' | 'research' | 'spec'

export interface ArticleMeta {
  /** 網址路徑 /docs/<slug> */
  slug: string
  title: string
  /** 研發基地第二排標籤的名稱,標題太長時才寫 */
  tab?: string
  category: ArticleCategory
  /** 一兩句摘要,用於列表與文章開頭 */
  summary: string
}

export const CATEGORY_LABEL: Record<ArticleCategory, string> = {
  course: '課程',
  research: '研究',
  spec: '工具與規格',
}

export const articles: ArticleMeta[] = [
  // 以 Markdown 呈現的文件(內容在 docs/registry.ts,頁面由 docs/DocPage.tsx 用同一個版型畫出)
  {
    slug: 'live',
    title: '即時教學畫面規格',
    category: 'spec',
    summary: '即時教學畫面引擎的規格：播放器外殼、舞台、演員、鏡頭、腳本格式，以及新增演員與驗證的流程。',
  },
]

export function findArticle(slug: string): ArticleMeta {
  const meta = articles.find((a) => a.slug === slug)
  if (!meta) throw new Error(`unknown article slug: ${slug}`)
  return meta
}
