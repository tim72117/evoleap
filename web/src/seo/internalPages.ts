// 研發基地內部頁的 SEO 資料。只由 StudioApp 與 build 使用,不會打包進公開的 JS。
import { articles } from '../studio/articles/registry'
import { NOT_FOUND, type PageMeta } from './pages'

// 以下都是研發基地用的內部頁(文件、課程提案、素材工具):noindex、不列入 sitemap。
// 標題保留各頁實際的 document.title,description 用頁面既有的摘要。
const internal = (path: string, title: string, description = '研發基地（內部使用）。'): PageMeta => ({
  path,
  title,
  description,
  noindex: true,
})

const DOCS_PAGES: PageMeta[] = [
  // Markdown 文件(live)的標題與摘要也登記在 articles,所以這裡一次涵蓋
  ...articles.map((a) => internal(`/docs/${a.slug}`, `${a.title} · 課程提案`, a.summary)),
]

// 標題對應各頁 ProposalLayout 的 title(document.title = 「<title> · 課程提案」)。
const PROPOSAL_PAGES: PageMeta[] = (
  [
    ['/studio', '研發基地'],
    ['/studio/members', '會員'],
    ['/studio/docs', '文件'],
    ['/studio/actor-interaction/showcase', '演員展示'],
    ['/studio/actor-interaction/ai-float', '浮動 AI 試做'],
    ['/studio/ai-tips', 'AI 工具技巧'],
    ['/studio/web-basics/5-1', '網頁運作知識 5.1 試做'],
    ['/studio/vibe-coding/4-1', 'L2 基礎 4.1 試做'],
    ['/studio/vibe-coding/4-2', 'L2 基礎 4.2 試做'],
    ['/studio/vibe-coding/4-3', 'L2 基礎 4.3 試做'],
    ['/studio/vibe-coding/15-1', 'L2 基礎 15.1 試做'],
    ['/studio/vibe-coding/15-2', 'L2 基礎 15.2 試做'],
    ['/studio/vibe-coding/15-3', 'L2 基礎 15.3 試做'],
    ['/studio/kids-web/xray', '兒童網頁課 X 光眼鏡草稿'],
    ['/studio/picture-book', '兒童繪本'],
    ['/studio/math-fraction', '數學實例化：分數披薩'],
    ['/studio/math-area', '數學實例化：圍籬與面積'],
    ['/studio/math-share', '數學實例化：分食物給動物'],
    ['/studio/print3d', '3D 列印：數學造形'],
    ['/studio/mangrove-lesson', '清疏水筆仔試做'],
    ['/studio/elephant-lesson', '大象的世界：種子的搬運工試作'],
    ['/studio/box-size', '3D 列印課 1.2 尺寸試做'],
    ['/studio/practice', '動手練習'],
    ['/studio/agent-studio', '虛擬開發介面'],
    ['/studio/fable-trial', '畫面試作：本機與網路上'],
    ['/studio/scenes', '場景'],
    ['/studio/live-script', '即時腳本'],
    ['/studio/git-sandbox', 'Git 練習場'],
    ['/studio/actor-interaction/scene', '互動教學場景'],
    ['/studio/actor-interaction/push', '互動場景：把演員推到主畫面'],
    ['/studio/actor-interaction/static', '互動場景：靜態演員'],
    ['/materials', '工具'],
  ] as const
).map(([path, name]) => internal(path, `${name} · 課程提案`))

const MATERIALS_PAGES: PageMeta[] = [
  internal('/materials/cover-designer', '課程封面'),
  internal('/materials/cover-cropper', '封面裁切工具'),
  internal('/materials/reel', '錄 Reel · 課程提案'),
  internal('/materials/voice-samples', '試聽語音'),
]

// 宣傳影片播放與逐格錄影頁(給 scripts/record-live.mjs 用):不在基地列出,但一樣只有管理員能開、noindex。
const RECORD_PAGES: PageMeta[] = [internal('/record', '宣傳影片 · 課程提案')]

export const INTERNAL_PAGES: PageMeta[] = [...DOCS_PAGES, ...PROPOSAL_PAGES, ...MATERIALS_PAGES, ...RECORD_PAGES]

const BY_PATH = new Map(INTERNAL_PAGES.map((p) => [p.path, p]))

/** 依網址找內部頁的 SEO 資料;結尾斜線視為同一頁。找不到回傳 NOT_FOUND。 */
export function findInternalPage(pathname: string): PageMeta {
  return BY_PATH.get(pathname.replace(/\/+$/, '')) ?? NOT_FOUND
}
