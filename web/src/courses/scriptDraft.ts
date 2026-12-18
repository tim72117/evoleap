import { useEffect, useState } from 'react'

// 單課頁的腳本草稿:哪一課有草稿、切換已發布/草稿的網址(畫面見 DraftSwitch.tsx)。
// 預覽草稿沿用網址的 ?draft=1(live/scripts.ts 讀腳本時帶給伺服器,只有管理員有效)。

/** GET /api/admin/script-drafts 的一筆(只用到的欄位);new:還沒有已發布版本 */
export type ScriptDraft = { path: string; courseId?: string; lessonId?: string; new: boolean }

/** 所有腳本草稿(只有管理員讀):讀到之前是 null;不是管理員、讀不到都是空的 */
export function useScriptDrafts(admin: boolean): ScriptDraft[] | null {
  const [drafts, setDrafts] = useState<ScriptDraft[] | null>(null)
  useEffect(() => {
    if (!admin) return
    let cancelled = false
    fetch('/api/admin/script-drafts')
      .then((r) => (r.ok ? (r.json() as Promise<{ drafts: ScriptDraft[] }>) : Promise.reject(new Error(String(r.status)))))
      .then((b) => !cancelled && setDrafts(b.drafts))
      .catch(() => !cancelled && setDrafts([]))
    return () => {
      cancelled = true
    }
  }, [admin])
  return admin ? drafts : []
}

/**
 * 這一課的草稿;沒有回 null。path 是草稿的腳本路徑,onlyDraft 是還沒有已發布版本。
 * 有腳本的課看它自己、旁白清單、章節音軌清單有沒有草稿;還沒有腳本的課看有沒有指定給它的新腳本草稿。
 */
export function lessonDraft(drafts: ScriptDraft[], course: string, id: string, script?: string): { path: string; onlyDraft: boolean } | null {
  const companion = /\.(voice|mix)\.json$/
  if (script) {
    const base = script.replace(/\.json$/, '')
    const paths = [script, `${base}.voice.json`, `${base}.mix.json`]
    if (!drafts.some((d) => paths.includes(d.path))) return null
    return { path: script, onlyDraft: drafts.some((d) => d.path === script && d.new) }
  }
  const own = drafts.find((d) => d.new && d.courseId === course && d.lessonId === id && !companion.test(d.path))
  return own ? { path: own.path, onlyDraft: true } : null
}

/** 目前網址加上 ?draft=1,或切回已發布(正式建置拿掉參數,開發站寫 ?draft=0)(其他參數與 # 保留) */
export function draftHref(href: string, draft: boolean): string {
  const url = new URL(href)
  if (draft) url.searchParams.set('draft', '1')
  // 開發站有草稿預設開草稿,所以切回已發布要明寫 draft=0
  else if (import.meta.env.DEV) url.searchParams.set('draft', '0')
  else url.searchParams.delete('draft')
  return `${url.pathname}${url.search}${url.hash}`
}
