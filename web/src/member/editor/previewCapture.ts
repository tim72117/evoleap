// MCP 截圖:依 scope 選截圖方式。每個 scope 函式「同步」序列化畫面(舞台已畫到指定時間),回傳一個非同步的完成函式去轉成 PNG;
// 這樣主流程能在序列化完立刻把舞台畫回原本位置。要加整個舞台、單一演員的截圖,在 captureScopes 加一個鍵就好。
import type { Stage } from '../../live/stage'
import type { Shell } from '../../live/shell'
import { deliverCapture, rasterize, serializeBoards } from '../../live/captureSvg'
import type { LiveCaptureReq } from './contract'

export type CaptureImage = { image: string; width: number; height: number }
/** 同步階段:從舞台 DOM 抓出要畫的資料;回傳的函式在非同步階段產生圖片 */
export type CaptureScope = (stageEl: HTMLElement, arg: string) => () => Promise<CaptureImage>

export const captureScopes: Record<string, CaptureScope> = {
  // 只截 svg 演員(不需要瀏覽器渲染 foreignObject)
  svg: (stageEl) => {
    const shots = serializeBoards(stageEl)
    return () => rasterize(shots)
  },
}

export async function runCapture(
  req: LiveCaptureReq,
  ctx: { stage: Stage; shell: Shell; stageEl: HTMLElement; duration: () => number; /** 截圖前呼叫:停掉進行中的點擊回應動畫 */ resetReact?: () => void },
): Promise<void> {
  const total = ctx.duration()
  try {
    const [name, ...rest] = (req.scope ?? 'svg').split(':')
    const scope = captureScopes[name]
    if (!scope) throw new Error(`截圖範圍「${req.scope}」還不支援(目前支援:${Object.keys(captureScopes).join('、')})`)
    // 學員點過的回應不要被截進去:先回到時間軸的畫面
    ctx.resetReact?.()
    ctx.stage.unreact()
    const keep = ctx.shell.time
    const at = Math.min(Math.max(req.at ?? keep, 0), total)
    ctx.stage.renderAt(at)
    let finish: () => Promise<CaptureImage>
    try {
      finish = scope(ctx.stageEl, rest.join(':'))
    } finally {
      ctx.stage.renderAt(keep)
    }
    const out = await finish()
    await deliverCapture(req.id, { ...out, at, duration: total })
  } catch (e) {
    await deliverCapture(req.id, { error: e instanceof Error ? e.message : String(e), at: 0, duration: total })
  }
}
