// 授權提示:AI(MCP)要修改一個不是畫面上顯示的專案時,後端推 auth_request 並等頁面回答(60 秒內)。
// 允許 = 這個專案在「這個頁面期間」可被 AI 寫入(不另存,重新整理或離開就失效);拒絕或逾時 = AI 收到「未授權」。
import { editorStore, useEditor } from './editorStore'
import styles from './AuthPrompt.module.css'

export function AuthPrompt() {
  const req = useEditor((s) => s.authRequests[0])
  const more = useEditor((s) => s.authRequests.length - 1)
  if (!req) return null
  return (
    <div className={styles.backdrop}>
      <div className={styles.box} role="alertdialog" aria-modal="true" aria-label="授權 AI 修改專案">
        <strong className={styles.title}>AI 要修改另一個專案</strong>
        <div className={styles.row}>
          <span className={styles.label}>專案</span>
          <span className={styles.value}>{req.projectName || req.project}</span>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>要做的事</span>
          <span className={styles.value}>{req.summary || '修改專案內容'}</span>
        </div>
        <p className={styles.hint}>這個專案不是畫面上顯示的那個。允許後,AI 在你離開或重新整理這個頁面之前都可以修改它;拒絕或不回應(60 秒)則這次修改不會執行。</p>
        {more > 0 && <p className={styles.hint}>還有 {more} 個授權請求在等。</p>}
        <div className={styles.btns}>
          <button onClick={() => void editorStore.answerAuthRequest(req.requestId, false)}>拒絕</button>
          <button className={styles.primary} autoFocus onClick={() => void editorStore.answerAuthRequest(req.requestId, true)}>
            允許
          </button>
        </div>
      </div>
    </div>
  )
}
