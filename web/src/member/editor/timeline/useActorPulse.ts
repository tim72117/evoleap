// 演員異動的呼吸燈:MCP 剛新增/修改的演員,時間軸圖層列的標籤閃爍(時間同 PULSE_MS)。
import { useEffect, useState } from 'react'
import { useEditor } from '../editorStore'
import { PULSE_MS } from './constants'

export function useActorPulse(): (id: string) => boolean {
  const actorFlash = useEditor((x) => x.actorFlash)
  const [pulseNow, setPulseNow] = useState(() => Date.now())
  const pulsing = Object.values(actorFlash).some((t) => pulseNow - t < PULSE_MS)
  useEffect(() => {
    setPulseNow(Date.now())
    if (!pulsing) return
    const id = window.setInterval(() => setPulseNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [pulsing, actorFlash])
  return (id) => pulseNow - (actorFlash[id] ?? 0) < PULSE_MS
}
