import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AuthPrompt } from './AuthPrompt'
import { LabTabs } from './character/LabTabs'
import { connectLiveDoc } from './liveDoc'
import { editorStore, useEditor } from './editorStore'
import { PreviewPlayer } from './PreviewPlayer'
import { ProjectSwitcher } from './ProjectSwitcher'
import { ScriptErrorBadge } from './ScriptErrorCard'
import { StylePicker } from './StylePicker'
import { useMcpGlow, useMcpParts } from './mcpActivity'
import { Timeline } from './Timeline'
import { AiMcpPanel } from './panels/AiMcpPanel'
import { AssetsPanel } from './panels/AssetsPanel'
import { ExportPanel } from './panels/ExportPanel'
import { InspectorPanel } from './panels/InspectorPanel'
import { ChangesPanel } from './panels/ChangesPanel'
import { ProjectPanel } from './panels/ProjectPanel'
import { ScenesPanel } from './panels/ScenesPanel'
import { ScriptPanel } from './panels/ScriptPanel'
import { TransitionsPanel } from './panels/TransitionsPanel'
import { VoicePanel } from './panels/VoicePanel'
import styles from './VideoEditorPage.module.css'

// 影片編輯器:中間是預覽播放器,下方是圖層 + 腳本時間軸,右邊可以打開「角色預覽」做動作編輯與預覽,
// 左右兩側是工具面板(其中一部分是模擬,之後再取捨)。資料和 MCP 共用同一份即時腳本(見 liveDoc.ts)。

type Tab = { id: string; label: string; mock?: boolean; node: ReactNode }

const LEFT: Tab[] = [
  { id: 'script', label: '腳本', node: <ScriptPanel /> },
  { id: 'scenes', label: '場景', node: <ScenesPanel /> },
  { id: 'project', label: '影片設定', node: <ProjectPanel /> },
  { id: 'changes', label: '異動', node: <ChangesPanel /> },
  { id: 'assets', label: '素材庫', mock: true, node: <AssetsPanel /> },
  { id: 'voice', label: '旁白', mock: true, node: <VoicePanel /> },
  { id: 'trans', label: '轉場', mock: true, node: <TransitionsPanel /> },
]
const RIGHT: Tab[] = [
  { id: 'inspector', label: '屬性', node: <InspectorPanel /> },
  { id: 'lab', label: '角色預覽', node: <LabTabs /> },
  { id: 'ai', label: 'AI · MCP', mock: true, node: <AiMcpPanel /> },
  { id: 'export', label: '匯出', mock: true, node: <ExportPanel /> },
]

const MOCK_KEY = 'evoleap:editor:show-mock'
function readShowMock(): boolean {
  try {
    return localStorage.getItem(MOCK_KEY) === '1'
  } catch {
    return false
  }
}

function Tabs({ tabs, value, onChange }: { tabs: Tab[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map((t) => (
        <TabButton key={t.id} t={t} on={t.id === value} onChange={onChange} />
      ))}
    </div>
  )
}
function TabButton({ t, on, onChange }: { t: Tab; on: boolean; onChange: (id: string) => void }) {
  const glow = useMcpGlow(t.id)
  return (
        <button role="tab" aria-selected={on} className={`${on ? styles.tabOn : styles.tab} ${glow}`} onClick={() => onChange(t.id)}>
          {t.label}
          {t.mock && <i className={styles.mock}>模擬</i>}
        </button>
  )
}
/** 面板外框:MCP 正在改這個面板時亮呼吸燈 */
function PanelBox({ id, children }: { id: string; children: ReactNode }) {
  const glow = useMcpGlow(id, true)
  return <div className={`${styles.panel} ${glow}`}>{children}</div>
}
/** 頂列「正在製作:…」提示與風格按鈕 */
function McpBusyChip() {
  const parts = useMcpParts()
  if (!parts.length) return null
  return <span className={styles.mcpChip} title="AI(MCP)正在改這些部位">AI 正在製作:{parts.join('、')}</span>
}
function StyleButton() {
  const glow = useMcpGlow('style')
  return <button className={glow} onClick={() => editorStore.openStylePicker()}>選擇風格</button>
}

export function VideoEditorPage() {
  const { leftTab: left, rightTab: right, labOpen, labSub } = useEditor((s) => s.ui)
  const [showMock, setShowMock] = useState(readShowMock)
  const conn = useEditor((s) => s.conn)
  const version = useEditor((s) => s.version)
  const loaded = useEditor((s) => s.loaded)
  const script = useEditor((s) => s.script)
  const canUndo = useEditor((s) => s.canUndo)
  const canRedo = useEditor((s) => s.canRedo)
  const saveError = useEditor((s) => s.saveError)
  const aspect = useEditor((s) => s.aspect)
  const docId = useEditor((s) => s.docId)

  useEffect(() => {
    editorStore.reset()
    const stop = connectLiveDoc(editorStore)
    // 網址帶 ?project=<id>(例如「我的影片」的開啟)只是預選:確認專案存在才顯示;不存 localStorage
    const want = new URLSearchParams(window.location.search).get('project')
    if (want) {
      void editorStore.loadDocItems().then(() => {
        if (editorStore.get().docs.some((d) => d.id === want)) editorStore.openDoc(want)
      })
    }
    return stop
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        void (e.shiftKey ? editorStore.redo() : editorStore.undo())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleMock = () => {
    const next = !showMock
    setShowMock(next)
    try {
      localStorage.setItem(MOCK_KEY, next ? '1' : '0')
    } catch {
      /* 忽略 */
    }
  }
  const leftTabs = showMock ? LEFT : LEFT.filter((t) => !t.mock)
  const leftId = leftTabs.some((t) => t.id === left) ? left : leftTabs[0].id
  const rightTabs = RIGHT.filter((t) => (labOpen || t.id !== 'lab') && (showMock || !t.mock))
  const rightId = rightTabs.some((t) => t.id === right) ? right : rightTabs[0].id
  // 沒有「目前專案」:一開始不載入任何專案,先選(選了才用 ?project= 連線顯示)
  if (!docId)
    return (
      <div className={styles.page}>
        <header className={styles.top}>
          <Link to="/member" className={styles.back}>
            ← 會員空間
          </Link>
          <strong>影片編輯器</strong>
          <span className={styles.status}>
            <i className={`${styles.dot} ${styles[conn]}`} />
            {conn === 'open' ? '已連線' : conn === 'connecting' ? '連線中…' : '重新連線中…'}
          </span>
        </header>
        <div className={styles.chooser}>
          <h2 className={styles.chooserTitle}>選擇專案</h2>
          <ProjectSwitcher variant="page" />
        </div>
        <AuthPrompt />
      </div>
    )
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link to="/member" className={styles.back}>
          ← 會員空間
        </Link>
        <strong>影片編輯器</strong>
        <ProjectSwitcher />
        <span className={styles.status} title={conn === 'open' ? '腳本與後端同步中;你或 AI 每改一次,版本加一' : undefined}>
          <i className={`${styles.dot} ${styles[conn]}`} />
          {conn === 'open' ? '已同步' : conn === 'connecting' ? '連線中…' : '重新連線中…'}
          {version > 0 && <> · 第 {version} 版</>}
          {loaded?.error && <ScriptErrorBadge className={styles.errBtn} error={loaded.error} script={script} />}
        </span>
        {saveError && <span className={styles.err}>存檔失敗:{saveError}</span>}
        <McpBusyChip />
        <span className={styles.spacer} />
        <button disabled={!canUndo} onClick={() => void editorStore.undo()} title="復原 (Ctrl+Z)">
          復原
        </button>
        <button disabled={!canRedo} onClick={() => void editorStore.redo()} title="重做 (Ctrl+Shift+Z)">
          重做
        </button>
        <button onClick={() => editorStore.set({ aspect: aspect === 'landscape' ? 'portrait' : 'landscape' })}>{aspect === 'landscape' ? '橫式 16:9' : '直式 9:16'}</button>
        <button aria-pressed={showMock} onClick={toggleMock} title="切換是否顯示標為「模擬」的頁籤">
          {showMock ? '模擬項目:顯示' : '模擬項目:隱藏'}
        </button>
        <StyleButton />
        <button onClick={() => editorStore.setUi({ labOpen: !labOpen })}>{labOpen ? '收起角色預覽' : '打開角色預覽'}</button>
      </header>
      <main className={`${styles.main} ${labSub === 'char' && labOpen && rightId === 'lab' ? styles.mainWide : ''}`}>
        <aside className={styles.left}>
          <Tabs tabs={leftTabs} value={leftId} onChange={(id) => editorStore.setUi({ leftTab: id })} />
          <PanelBox id={leftId}>{leftTabs.find((t) => t.id === leftId)?.node}</PanelBox>
        </aside>
        <section className={styles.preview}>
          <PreviewPlayer />
        </section>
        <aside className={styles.right}>
          <Tabs tabs={rightTabs} value={rightId} onChange={(id) => editorStore.setUi({ rightTab: id })} />
          <PanelBox id={rightId}>{rightTabs.find((t) => t.id === rightId)?.node}</PanelBox>
        </aside>
        <section className={styles.timeline}>
          <Timeline />
        </section>
      </main>
      <StylePicker />
      <AuthPrompt />
    </div>
  )
}
