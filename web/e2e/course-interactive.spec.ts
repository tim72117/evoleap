// 指定課程的互動場景檢查(@course):預設不執行,要手動指定課程才跑。
//
//   COURSE=launch/0-3 npm run e2e:course                       # 課程代號/單課代號(網址 /courses/launch/0-3)
//   COURSE=launch/0-3,software/1 npm run e2e:course            # 可接多課,逗號分隔
//   COURSE=launch/0-3 npm run e2e:course -- --project=desktop  # 只跑桌機(或 --project=mobile)
//   COURSE_BASE=http://localhost:5190 COURSE=launch/0-3 npm run e2e:course   # 測正在跑的 server(本機 dev 或自己 build 的 server)
//
// 沒設 COURSE:整組顯示為 skipped(npm run test:e2e、CI 分片照常,不會找不到測試)。
// 沒設 COURSE_BASE:用 playwright.config.ts 的測試 server(8198,假資料,通常沒有指定的課),所以測真實課程時要設 COURSE_BASE,
// 指到有該課資料的 server(本機 dev:先啟動 go run ./cmd/server 與 npm run dev,用 http://localhost:5190;或 go run 加 -dist ../web/dist 的 server)。
//
// 每個互動場景(腳本裡 checkpoint 的互動區間;播放器 data-phase="interacting")都檢查:
//   1. 進入場景時有互動呼吸提示(.attend-ring,動畫 attend-wave,見 studio/interactive/attend.ts),而且在畫面內、可見
//   2. 逐步照提示操作(點提示的目標),每一步後:沒有 console error / pageerror / 失敗的請求 / HTTP 4xx、5xx;
//      舞台上的演員沒有空白;提示還在就仍在畫面內;場景沒有結束時下一步的提示接得上(或出現「下一段」)
//   3. 按「下一段」後場景收起、影片接著播(時間往前走;下一個區間緊接著時直接進入下一個場景)
// 為了不用等整支影片,播放速度設 2×。只用 DOM / class / computed style 判斷,不比對截圖。
import { expect, test, type Page } from '@playwright/test'
import { collectErrors, landscape, loginAsNewStudent, mapLessons } from './support'

const COURSES = (process.env.COURSE ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const NEXT = '下一段'
const MAX_STEPS = 10

type Snap = { phase: string; ended: boolean; t: number }
const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => {
    const vp = document.querySelector('.vp')!
    return { phase: vp.getAttribute('data-phase') ?? '', ended: vp.classList.contains('ended'), t: Number(document.querySelector('.vp-bar')?.getAttribute('aria-valuenow') ?? 0) }
  })

interface Ring { x: number; y: number; w: number; h: number; anim: string }
/** 目前所有互動呼吸提示(.attend-ring)的位置與動畫名稱 */
const rings = (page: Page): Promise<Ring[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.attend-ring')].map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, anim: getComputedStyle(el).animationName }
    }),
  )

/** 舞台上可見的演員有沒有內容(空白 = 沒有任何子元素、shadow 內容與文字) */
const blankActors = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.vp .st-cast > *')]
      .filter((el) => {
        const cs = getComputedStyle(el)
        return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0
      })
      .filter((el) => {
        const r = el.getBoundingClientRect()
        const content = el.children.length + (el.shadowRoot?.childElementCount ?? 0) + (el.textContent ?? '').trim().length
        return r.width < 1 || r.height < 1 || content === 0
      })
      .map((el) => el.className || el.tagName),
  )

/** 提示在 .vp 與視窗範圍內(容許 2px) */
async function ringInBounds(page: Page, r: Ring): Promise<boolean> {
  const box = (await page.locator('.vp').boundingBox())!
  const vw = page.viewportSize()!
  const eps = 2
  return r.w >= 4 && r.h >= 4 && r.x >= Math.max(box.x, 0) - eps && r.y >= Math.max(box.y, 0) - eps && r.x + r.w <= Math.min(box.x + box.width, vw.width) + eps && r.y + r.h <= Math.min(box.y + box.height, vw.height) + eps
}

/** 開始後等到有提示(最多 timeout 毫秒),沒有回傳空陣列 */
async function waitRings(page: Page, timeout: number): Promise<Ring[]> {
  const until = Date.now() + timeout
  for (;;) {
    const r = await rings(page)
    if (r.length || Date.now() > until || (await snap(page)).phase !== 'interacting') return r
    await page.waitForTimeout(150)
  }
}

if (!COURSES.length) {
  test('指定課程的互動場景檢查(沒設 COURSE,不執行) @course', () => {
    test.skip(true, '手動執行:COURSE=launch/0-3 npm run e2e:course(說明見檔案開頭)')
  })
}

for (const spec of COURSES) {
  test(`課程 ${spec} 的互動場景:呼吸提示、逐步操作、每步畫面正常 @course`, async ({ page, request }) => {
    test.setTimeout(15 * 60_000)
    const [courseId, lessonUrlId] = spec.split('/')
    if (!courseId || !lessonUrlId) throw new Error(`COURSE 要寫成「課程/單課」,例如 launch/0-3,收到:${spec}`)

    // ---- 找到這一課與它的腳本 ----
    const mapRes = await request.get(`/api/courses/${courseId}/map`)
    test.skip(mapRes.status() === 404, `找不到課程 ${courseId}:這台 server(${test.info().project.use.baseURL})沒有這門課。要測真實課程請設 COURSE_BASE 指到有資料的 server`)
    const lesson = (await mapLessons(request, courseId)).find((l) => l.id.replace(/\./g, '-') === lessonUrlId)
    test.skip(!lesson, `課程 ${courseId} 沒有單課 ${lessonUrlId}`)
    test.skip(lesson!.status !== 'open', `${spec} 還沒發布(狀態 ${lesson!.status}),只測已發布的課`)
    test.skip(!lesson!.script, `${spec} 沒有即時教學腳本`)

    const errors = collectErrors(page)
    if ((await request.get(`/api/scripts/${lesson!.script}`)).status() === 401) await loginAsNewStudent(page)
    const scriptRes = await page.request.get(`/api/scripts/${lesson!.script}`)
    expect(scriptRes.status(), `讀腳本 ${lesson!.script}`).toBe(200)
    const checkpoints: { checkpoint: string }[] = []
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) return v.forEach(walk)
      if (!v || typeof v !== 'object') return
      const o = v as Record<string, unknown>
      if (typeof o.checkpoint === 'string') checkpoints.push(o as { checkpoint: string })
      Object.values(o).forEach(walk)
    }
    walk(((await scriptRes.json()) as { steps?: unknown }).steps)
    test.skip(!checkpoints.length, `${spec} 的腳本沒有互動場景(沒有 checkpoint),不檢查`)
    test.info().annotations.push({ type: '互動點', description: checkpoints.map((c) => c.checkpoint).join(' / ') })

    // ---- 播放(互動模式、2×)----
    await page.goto(landscape(`/courses/${courseId}/${lessonUrlId}`))
    await expect(page.locator('.vp')).toBeVisible()
    await expect(page.locator('.vp-bar')).toHaveAttribute('aria-valuemax', /[1-9]/, { timeout: 30_000 })
    // 控制列在手機(compact)會自動隱藏,用 dispatchEvent 不受可見性影響;設不成就照 1× 播,不影響檢查
    await page.locator('.vp-rate').dispatchEvent('click', undefined, { timeout: 5_000 }).catch(() => {})
    await page.locator('.vp-menu [data-rate="2"]').dispatchEvent('click', undefined, { timeout: 5_000 }).catch(() => {})
    if ((await page.locator('.vp').evaluate((el) => el.classList.contains('paused')))) await page.locator('.vp-play').first().click()

    const failures: string[] = []
    const log = (m: string): void => console.log(`[${spec}] ${m}`)
    const check = async (label: string): Promise<void> => {
      const blank = await blankActors(page)
      if (blank.length) failures.push(`${label}:演員空白 ${blank.join(',')}`)
      if (errors.length) failures.push(`${label}:瀏覽器錯誤 ${errors.splice(0).join(' | ')}`)
    }

    let scenes = 0
    // 按「下一段」後,下一個區間若緊接著就直接進入(phase 一直是 interacting),所以不看 phase 的變化,而是自己記「這一段做完了」
    let entered = false
    for (;;) {
      const s = await snap(page)
      if (s.ended) break
      if (s.phase !== 'interacting') {
        entered = false
        await page.waitForTimeout(200)
        continue
      }
      if (entered) {
        await page.waitForTimeout(200)
        continue
      }
      entered = true
      scenes++
      const where = `場景 ${scenes}(約 ${s.t}s)`

      // (a) 進入場景就要有呼吸提示
      let current = await waitRings(page, 6_000)
      if (!current.length) failures.push(`${where}:進入場景沒有互動呼吸提示(.attend-ring)`)
      await check(`${where} 進入`)

      // (b) 逐步照提示操作
      let same = 0
      for (let step = 1; step <= MAX_STEPS && current.length; step++) {
        const label = `${where} 第 ${step} 步`
        const r = current[0]
        if (r.anim !== 'attend-wave') failures.push(`${label}:提示沒有呼吸動畫(animation-name=${r.anim})`)
        if (!(await ringInBounds(page, r))) failures.push(`${label}:提示不在畫面範圍內(${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}×${Math.round(r.h)})`)
        log(`${label}:點提示 (${Math.round(r.x + r.w / 2)},${Math.round(r.y + r.h / 2)})`)
        await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2)
        await page.waitForTimeout(800)
        await check(label)
        if ((await snap(page)).phase !== 'interacting') break
        const next = await waitRings(page, 3_000)
        if (!next.length) {
          // 沒有下一個目標:要看得到「下一段」(場景做完等學員繼續),否則就是提示沒接上
          if (!(await page.getByRole('button', { name: NEXT, exact: true }).isVisible())) failures.push(`${label}:操作後沒有下一個呼吸提示,也沒有「${NEXT}」`)
          break
        }
        same = next[0].x === r.x && next[0].y === r.y ? same + 1 : 0
        current = next
        if (same >= 2) break // 同一個目標點了還在(例如開關類提示),不重複點
      }

      // (c) 按「下一段」:場景收起、影片接著播(下一個區間緊接著時直接進入下一個場景)
      const btn = page.getByRole('button', { name: NEXT, exact: true })
      if (!(await btn.isVisible())) {
        failures.push(`${where}:找不到「${NEXT}」,無法離開場景`)
        break
      }
      const t0 = (await snap(page)).t
      await btn.click()
      entered = false
      await page.waitForTimeout(400)
      try {
        await expect
          .poll(async () => {
            const n = await snap(page)
            return n.ended || n.phase !== 'interacting' || n.t > t0
          }, { timeout: 10_000, message: '按「下一段」後影片沒有往前播' })
          .toBe(true)
      } catch (e) {
        failures.push(`${where}:${(e as Error).message.split('\n')[0]}`)
        break
      }
      await check(`${where} 收起後`)
    }

    test.info().annotations.push({ type: '實際進入的互動場景數', description: String(scenes) })
    expect(scenes, `腳本有 ${checkpoints.length} 個互動點,但播放時一個互動場景都沒進入(data-phase 從沒變成 interacting)`).toBeGreaterThan(0)
    expect(failures, failures.join('\n')).toEqual([])
  })
}
