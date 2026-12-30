import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { mountShell, type Shell } from '../../live/shell'
import '../../live/shell.css'
import { createStage, type Stage } from '../../live/stage'
import { chaptersOf } from '../../member/editor/chaptersModel'
import { normalizeScenes } from '../interactive/sceneNormalize'
import { ProposalLayout } from '../proposal/ProposalLayout'
import ui from '../proposal/proposal.module.css'
import { deliverCapture, rasterize, serializeBoards } from '../../live/captureSvg'
import { setLiveSites } from '../../live/actors/browser/actor'
import { listProjects } from '../../member/editor/liveDoc'
import { liveEventsUrl, parseSnapshot, reportLoad, resumeAt, setLiveProject, type LiveSnapshot } from '../../live/liveScript'
import styles from './LiveScriptPage.module.css'

// 即時腳本:AI 工具透過 MCP(evoleap mcp)改後端的臨時腳本,這一頁訂閱推播,收到新版本就重新載入舞台、停在原本的位置附近,
// 並把載入結果回報給後端(成功的長度,或錯在哪一步),AI 用 live_wait_report 看。規則見 ./liveScript.ts。

type Conn = 'connecting' | 'open' | 'retrying'
const CONN_LABEL: Record<Conn, string> = { connecting: '連線中…', open: '已連線', retrying: '連線中斷，重新連線中…' }

export function LiveScriptPage() {
  const boxRef = useRef<HTMLDivElement>(null)
  const [conn, setConn] = useState<Conn>('connecting')
  const [snap, setSnap] = useState<LiveSnapshot | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ version: number; error?: string; duration?: number } | null>(null)
  // 沒有「目前專案」:這一頁顯示哪個專案由網址 ?project= 決定(下拉選單切換 = 重連)
  const [params, setParams] = useSearchParams()
  const projectId = params.get('project') ?? ''
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    let dead = false
    listProjects()
      .then((r) => !dead && setProjects(r.items.map((d) => ({ id: d.id, name: d.name }))))
      .catch(() => undefined)
    return () => {
      dead = true
    }
  }, [])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    setLiveProject(projectId)
    setSnap(null)
    setLoaded(null)
    const stageEl = document.createElement('div')
    const stage: Stage = createStage(stageEl)
    const vp: Shell = mountShell(box, { stage: stageEl, title: '即時腳本', globalKeys: false })
    // 自由操作(試做):點演員身上標著 data-t 的元素(演員要有 press,cast 寫 free: true),演出演員回傳的步驟,疊在目前的畫面上;
    // 拖進度條或重新載入腳本時回到時間軸的畫面
    let raf = 0
    let totalMs = 0
    // 學員點過的回應畫面清掉、回到時間軸的畫面(進行中的回應動畫一併停掉)
    const resetReact = () => {
      cancelAnimationFrame(raf)
      stage.unreact()
    }
    const showNotice = (msg: string) => {
      if (!disposed) setNotice(msg)
    }
    // MCP 的截圖請求:畫到指定的時間、同步序列化、立刻畫回原本的位置,再慢慢轉成 PNG 交回去
    const capture = async (req: { id: string; at?: number; scope?: string }) => {
      try {
        // 此頁只截 svg 演員;其他範圍明確回報不支援(不要默默改成 svg)
        const scope = (req.scope ?? 'svg').split(':')[0]
        if (scope !== 'svg') {
          const msg = `此頁(即時腳本)不支援截圖範圍「${req.scope}」,只支援 svg;要用 ${req.scope} 請到剪輯編輯器`
          showNotice(msg)
          throw new Error(msg)
        }
        resetReact()
        const keep = vp.time
        const at = Math.min(Math.max(req.at ?? keep, 0), totalMs)
        stage.renderAt(at)
        let shots: ReturnType<typeof serializeBoards>
        try {
          shots = serializeBoards(stageEl)
        } finally {
          stage.renderAt(keep)
        }
        const out = await rasterize(shots)
        await deliverCapture(req.id, { ...out, at, duration: totalMs })
      } catch (e) {
        await deliverCapture(req.id, { error: e instanceof Error ? e.message : String(e), at: 0, duration: totalMs })
      }
    }
    const onPress = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-t]')
      const actor = el?.closest<HTMLElement>('.slot[data-free]')?.dataset.cast
      const steps = el && actor ? stage.press(actor, el.dataset.t!) : null
      if (!el || !actor || !steps?.length) return
      let run: { id: number; duration: number }
      try {
        run = stage.react(steps.map((x) => ({ ...x, on: actor })) as never, { fromFrame: true })
      } catch (err) {
        showNotice(`自由操作失敗:${err instanceof Error ? err.message : String(err)}`)
        return
      }
      cancelAnimationFrame(raf)
      const began = performance.now()
      const t0 = vp.time
      const wasPlaying = vp.playing
      const tick = (now: number) => {
        // 學員拖了進度條、按了播放/暫停、時間被跳走:放棄這段回應,回到時間軸的畫面,不要蓋掉剛拖到的畫面
        if (vp.scrubbing || vp.playing !== wasPlaying || (wasPlaying ? vp.time < t0 : vp.time !== t0)) {
          resetReact()
          stage.renderAt(vp.time)
          return
        }
        const ms = Math.min(run.duration, now - began)
        try {
          stage.reactAt(run.id, ms)
        } catch (err) {
          showNotice(`自由操作失敗:${err instanceof Error ? err.message : String(err)}`)
          return
        }
        if (ms < run.duration) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    stageEl.addEventListener('click', onPress)
    // MCP 的操控:seek、play、pause 之前先回到時間軸的畫面;select 是剪輯編輯器的功能,此頁明確回報不支援
    const control = (c: NonNullable<LiveSnapshot['control']>) => {
      if (c.op === 'select') return showNotice('此頁(即時腳本)不支援 control「select」(選取步驟),請到剪輯編輯器')
      if (c.op === 'seek') {
        resetReact()
        vp.seek(Math.min(Math.max(c.at ?? 0, 0), totalMs))
        stage.renderAt(vp.time)
      } else if (c.op === 'play') {
        resetReact()
        stage.renderAt(vp.time)
        vp.play()
      } else if (c.op === 'pause') vp.pause()
    }
    let disposed = false
    // 一次只載入一版;載入中又來了新版本,載完再載最新的那一版(中間的版本跳過)
    let busy = false
    let pending: LiveSnapshot | null = null
    // 上一個載入成功的版本:新版本載入失敗時(load 會先清掉舞台)重新載回它,舞台不會停在一半
    let lastGood: LiveSnapshot | null = null

    const apply = async (s: LiveSnapshot) => {
      if (busy) {
        pending = s
        return
      }
      busy = true
      const prev = vp.time
      resetReact()
      try {
        await document.fonts.ready
        setLiveSites(s.assets)
        const duration = await stage.load(normalizeScenes(s.script) as typeof s.script, { strictScenery: true })
        if (disposed) return
        vp.update({ title: s.script.title || '即時腳本', duration, renderAt: (ms) => stage.renderAt(ms), chapters: stage.chapters, stops: stage.stops })
        vp.seek(resumeAt(prev, duration))
        stage.renderAt(vp.time)
        lastGood = s
        totalMs = duration
        setLoaded({ version: s.version, duration })
        void reportLoad(s.version, { duration })
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e)
        if (!disposed) setLoaded({ version: s.version, error })
        void reportLoad(s.version, { error })
        if (lastGood && !disposed) {
          try {
            setLiveSites(lastGood.assets)
            const duration = await stage.load(normalizeScenes(lastGood.script) as typeof lastGood.script, { strictScenery: true })
            vp.update({ duration, chapters: stage.chapters, stops: stage.stops })
            vp.seek(resumeAt(prev, duration))
            stage.renderAt(vp.time)
          } catch {
            // 上一版本來能載入,這裡不會失敗;萬一失敗就留著空的舞台
          }
        }
      } finally {
        busy = false
        const next = pending
        pending = null
        if (next && !disposed) void apply(next)
      }
    }

    // 只在切到這一頁時連線:後端看有沒有連線,決定這個帳號的 AI 工具能不能讀、改腳本。
    // 斷線 EventSource 會自己重連,連上後伺服器先送目前的版本
    let es: EventSource | null = null
    let shown = ''
    const connect = () => {
      if (es || document.visibilityState === 'hidden') return
      setConn('connecting')
      es = new EventSource(liveEventsUrl(projectId))
      es.onopen = () => setConn('open')
      es.onerror = () => setConn('retrying')
      es.addEventListener('script', (ev) => {
        const data = (ev as MessageEvent<string>).data
        const s = parseSnapshot(data)
        if (!s || !projectId) return
        if (s.capture) return void capture(s.capture)
        if (s.control) return control(s.control)
        // 切回來時版本沒變:不用重新載入,停在原本的位置
        const key = JSON.stringify([s.version, s.script])
        if (key === shown) return
        shown = key
        setSnap(s)
        void apply(s)
      })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        es?.close()
        es = null
      } else connect()
    }
    document.addEventListener('visibilitychange', onVisibility)
    connect()
    return () => {
      cancelAnimationFrame(raf)
      stageEl.removeEventListener('click', onPress)
      disposed = true
      document.removeEventListener('visibilitychange', onVisibility)
      es?.close()
      vp.destroy()
      setLiveProject('')
    }
  }, [projectId])

  const chapters = chaptersOf(snap?.script)
  const size = chapters ? `${chapters.length} 章` : `${snap?.script.steps?.length ?? 0} 步`
  const stale = snap && loaded && loaded.version !== snap.version
  return (
    <ProposalLayout title="即時腳本" footer="API：server/internal/api/livescript.go · MCP：evoleap mcp">
      <h1>即時腳本</h1>
      <p className={ui.lead}>
        在 AI 工具裡透過 MCP 改這份臨時腳本，這裡會即時照著演。只有用同一個帳號、而且正切在這一頁時，AI 才讀得到、改得了。加入 Claude Code：
        <code className={styles.cmd}>claude mcp add evoleap -- evoleap -api http://localhost:8190 mcp</code>
        （先用 <code>evoleap -api http://localhost:8190 login -console http://localhost:5190</code> 以管理員登入）。臨時腳本只放在伺服器的記憶體，重啟就沒了。
      </p>
      <p className={ui.lead}>
        <label>
          顯示的專案：
          <select value={projectId} onChange={(e) => setParams(e.target.value ? { project: e.target.value } : {})}>
            <option value="">（選擇專案）</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name || p.id}
              </option>
            ))}
          </select>
        </label>
      </p>
      <div className={styles.status} role="status">
        <span className={`${styles.dot} ${styles[conn]}`} aria-hidden="true" />
        <span>{CONN_LABEL[conn]}</span>
        {snap && (
          <span>
            第 {snap.version} 版 · {size}
          </span>
        )}
        {loaded && !loaded.error && !stale && <span>已載入，長度 {((loaded.duration ?? 0) / 1000).toFixed(1)} 秒</span>}
        {stale && <span>載入新版本中…</span>}
      </div>
      {loaded?.error && !stale && (
        <p className={ui.note} role="alert">
          第 {loaded.version} 版載入失敗：{loaded.error}（已回報給 AI；舞台停在上一個能演的版本）
        </p>
      )}
      {notice && (
        <p className={ui.note} role="alert">
          {notice}
        </p>
      )}
      <div ref={boxRef} className={styles.box} data-testid="live-script-player" />
      {chapters && (
        <details className={styles.source} open>
          <summary>章節 → 場景（修改旁白與動作請用影片編輯器）</summary>
          <ul>
            {chapters.map((c) => (
              <li key={c.id}>
                {c.title || c.id}
                <ul>{c.scenes.map((sc) => <li key={sc.id}>{sc.title || sc.id}{sc.interact ? '（互動）' : ''}</li>)}</ul>
              </li>
            ))}
          </ul>
        </details>
      )}
      {snap && (
        <details className={styles.source}>
          <summary>目前的腳本（第 {snap.version} 版）</summary>
          <pre>{JSON.stringify(snap.script, null, 2)}</pre>
        </details>
      )}
    </ProposalLayout>
  )
}
