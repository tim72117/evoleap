// 研發基地的 AI 情境清單是資料檔(content/live/data/,寫入課程資料時進資料庫),頁面向 GET /api/scripts/data/… 讀。
// 這台 E2E server 用 -open-studio(每個人都當管理員)。
import { expect, test } from '@playwright/test'
import { collectErrors } from './support'

test('清單頁從資料庫讀:AI 情境', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/studio/ai-scenarios')
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.getByText('讀取中…')).toHaveCount(0)
  expect(errors).toEqual([])
})
