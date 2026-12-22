// 腳本錯誤卡片:把舞台丟出的原始錯誤字串(見 scriptError.ts)變成人看得懂的標題 + 說明 + 建議 + 跳到出錯那一步。
// full:腳本面板用,顯示全部;compact:預覽上方的紅條,一行標題 + 建議 + 跳到按鈕。
import { useMemo, useState } from 'react'
import { editorStore } from './editorStore'
import { errorTitle, parseScriptError, type ParsedScriptError, type ScriptLike } from './scriptError'
import styles from './ScriptErrorCard.module.css'

/** 選取出錯那一步;時間軸有對應區塊就跳到它的開頭 */
export function gotoErrorStep(step: number | undefined): void {
  if (!step) return
  editorStore.select({ step: step - 1 })
  const b = editorStore.get().timeline.blocks.find((x) => x.index === step - 1)
  if (b) editorStore.seek(b.start)
}

/** 可直接貼給 Claude 的描述 */
export function errorForAi(e: ParsedScriptError): string {
  const lines = [`影片編輯器的腳本載入失敗:${errorTitle(e)}`]
  if (e.step) lines.push(`步驟編號:第 ${e.step} 步(update_live_step 的 index 是 ${e.step - 1},0 起算)`)
  if (e.actor) lines.push(`演員:${e.actor}${e.action ? `,動作:${e.action}` : ''}`)
  lines.push(`錯誤:${e.message}`)
  if (e.hint) lines.push(`建議:${e.hint}`)
  if (e.snippet) lines.push(`該步 JSON(可能被截斷):${e.snippet}`)
  lines.push(`原始訊息:${e.raw}`)
  lines.push('請用 update_live_step / move_live_step 只修出錯的那一步(或調整順序),不要自己改整份腳本。')
  return lines.join('\n')
}

export function ScriptErrorCard({ error, script, variant }: { error: string; script?: ScriptLike | null; variant: 'full' | 'compact' }) {
  const e = useMemo(() => parseScriptError(error, script ?? undefined), [error, script])
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(errorForAi(e))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* 剪貼簿不可用就算了 */
    }
  }

  if (variant === 'compact') {
    return (
      <div className={`${styles.card} ${styles.compact}`}>
        <span className={styles.line}>
          <span className={styles.title}>{errorTitle(e)}</span>
          {e.hint ? <> · {e.hint}</> : <> · {e.message}</>}
          <span className={styles.tail}>(畫面停在上一個能演的版本)</span>
        </span>
        {e.step && (
          <button className={`${styles.btn} ${styles.shrink}`} onClick={() => gotoErrorStep(e.step)}>
            跳到第 {e.step} 步
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={`${styles.card} ${styles.full}`}>
      <div className={styles.title}>{errorTitle(e)}</div>
      <div className={styles.msg}>
        {e.actor && (
          <span className={styles.tail}>
            {e.actor}
            {e.action ? ` · ${e.action}` : ''}:
          </span>
        )}
        {e.message}
      </div>
      {e.hint && (
        <div className={styles.hint}>
          <b>建議</b>
          {e.hint}
        </div>
      )}
      <div className={styles.row}>
        {e.step && (
          <button className={`${styles.btn} ${styles.btnMain}`} onClick={() => gotoErrorStep(e.step)}>
            跳到第 {e.step} 步
          </button>
        )}
        <button className={styles.btn} onClick={() => void copy()}>
          {copied ? '已複製' : '複製給 AI'}
        </button>
      </div>
    </div>
  )
}

/** 頁首用:只顯示短標題,整塊可點跳到該步 */
export function ScriptErrorBadge({ error, script, className }: { error: string; script?: ScriptLike | null; className?: string }) {
  const e = useMemo(() => parseScriptError(error, script ?? undefined), [error, script])
  return (
    <button className={className} title={e.hint} onClick={() => gotoErrorStep(e.step)} style={{ cursor: e.step ? 'pointer' : 'default' }}>
      · {errorTitle(e)}
    </button>
  )
}
