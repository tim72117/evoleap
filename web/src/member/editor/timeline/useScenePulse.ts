// 場景異動的呼吸燈:MCP(或自己)剛改過的場景,色塊閃爍 8 秒。
import { useEffect, useState } from 'react'
import { useEditor } from '../editorStore'
import { sceneKey } from '../sceneDiff'
import { PULSE_MS } from './constants'

export function useScenePulse() {
  const sceneFlash = useEditor((x) => x.sceneFlash)
  const sceneEntries = useEditor((x) => x.sceneChanges)
  const [pulseNow, setPulseNow] = useState(() => Date.now())
  const pulsing = Object.values(sceneFlash).some((t) => pulseNow - t < PULSE_MS)
  useEffect(() => {
    setPulseNow(Date.now())
    if (!pulsing) return
    const id = window.setInterval(() => setPulseNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [pulsing, sceneEntries])
  return (sc: { checkpoint: string; step: number; id: string; top?: boolean }): boolean => pulseNow - (sceneFlash[sceneKey(sc.checkpoint, sc.step, sc.id, sc.top)] ?? 0) < PULSE_MS
}
