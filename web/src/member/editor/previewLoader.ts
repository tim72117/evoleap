// 預覽播放器的腳本載入器:一次只載一版,載入中又來新版就載完再載最新;失敗時退回上一個能演的版本,播放位置用 resumeAt 保持。
// 載入結果同步到 editorStore,並回報給後端(MCP 的 live_wait_report / get_timeline 讀這個)。
import { setLiveSites } from '../../live/actors/browser/actor'
import type { Stage, StageScript } from '../../live/stage'
import type { Shell } from '../../live/shell'
import { reportLoad, resumeAt, type ReportedTimeline } from '../../live/liveScript'
import type { TimelineData } from './contract'
import { editorStore } from './editorStore'
import { expandDemos, remapErrorSteps, type DemoExpansion } from './previewDemos'
import { deriveTimeline } from './timelineModel'

export interface PreviewSnapshot {
  version: number
  script: StageScript
  assets: Record<string, { title?: string; html: string; css?: string; js?: string }>
}

/** 區塊只放 index >= 0 的(舞台自己展開出來的不能編輯,也不回報) */
export function toReported(t: TimelineData): ReportedTimeline {
  return {
    blocks: t.blocks.filter((b) => b.index >= 0).map((b) => ({ index: b.index, kind: b.kind, actor: b.actor, start: Math.round(b.start), dur: Math.round(b.dur), label: b.label })),
    narrations: t.narrations.map((n) => ({ start: Math.round(n.start), text: n.text })),
    chapters: t.chapters.map((c) => ({ at: Math.round(c.at), label: c.label })),
  }
}

export interface PreviewLoader {
  apply(s: PreviewSnapshot): void
  /** 目前載入成功的長度(毫秒) */
  readonly duration: number
}

export function createPreviewLoader(stage: Stage, shell: Shell, initialTime: number, isDisposed: () => boolean): PreviewLoader {
  let busy = false
  let pending: PreviewSnapshot | null = null
  let lastGood: { snap: PreviewSnapshot; expansion: DemoExpansion | null } | null = null
  let first = true
  let total = 0

  const show = (duration: number, title: string, prev: number): void => {
    shell.update({ title, duration, renderAt: (ms) => stage.renderAt(ms), chapters: stage.chapters, stops: stage.stops })
    shell.seek(resumeAt(prev, duration))
    stage.renderAt(shell.time)
    total = duration
  }

  const run = async (s: PreviewSnapshot): Promise<void> => {
    if (busy) {
      pending = s
      return
    }
    busy = true
    const prev = first ? initialTime : shell.time
    first = false
    let expansion: DemoExpansion | null = null
    try {
      await document.fonts.ready
      setLiveSites(s.assets)
      // 有 demo 的互動點:在副本上展開成主時間軸(原腳本不改);預覽沒有語音資料,長度依字數
      expansion = expandDemos(s.script, undefined)
      const play = expansion?.script ?? s.script
      const duration = await stage.load(play, { strictScenery: true })
      if (isDisposed()) return
      show(duration, s.script.title || '即時腳本', prev)
      lastGood = { snap: s, expansion }
      const timeline = deriveTimeline(play, stage, expansion)
      editorStore.set({ loaded: { version: s.version, duration }, duration, timeline, time: shell.time })
      void reportLoad(s.version, { duration, timeline: toReported(timeline) })
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e)
      // 展開後步驟變多:錯誤裡的「第 N 步」換算回真實腳本的步號
      const error = expansion ? remapErrorSteps(raw, expansion.origin) : raw
      if (!isDisposed()) editorStore.set({ loaded: { version: s.version, error } })
      void reportLoad(s.version, { error })
      if (lastGood && !isDisposed()) {
        try {
          const good = lastGood
          setLiveSites(good.snap.assets)
          const play = good.expansion?.script ?? good.snap.script
          const duration = await stage.load(play, { strictScenery: true })
          show(duration, good.snap.script.title || '即時腳本', prev)
          editorStore.set({ duration, timeline: deriveTimeline(play, stage, good.expansion), time: shell.time })
        } catch {
          // 上一版本來能載入,這裡不會失敗;萬一失敗就留著空的舞台
        }
      }
    } finally {
      busy = false
      const next = pending
      pending = null
      if (next && !isDisposed()) void run(next)
    }
  }

  return {
    apply: (s) => void run(s),
    get duration() {
      return total
    },
  }
}
