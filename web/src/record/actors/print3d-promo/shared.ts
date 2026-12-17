// print3d-promo 兩位演員共用的常數與小工具(版面與時間對齊 v4 影片)。
export const W = 1080
export const H = 1920
/** 七段旁白(字卡)的開始時間,對應腳本 tech-news/print3d-reel.json 的七段 narration;每段長度 = 整段一次錄的旁白長度 + 約 0.1 秒(腳本 voice.gap),旁白連著念,重錄旁白要一起改 */
export const STARTS = [0, 3600, 6400, 10050, 12800, 18200, 20650]
/** 結尾「按讚追蹤」那一句開始的時間(同一張結尾字卡上跳出來) */
export const OUTRO = 22900
/** 舞台時間表從 400ms 才開始排第一步(stage.ts 的 t = 400);演員用 ms - LEAD 對齊 v4 的時間軸(v4 的 0 = 腳本第一步開始) */
export const LEAD = 400
/** 課程操作畫面框(舞台座標,縮 0.84 水平置中,內縮 16 的白框) */
export const SCREEN = { x: 103, y: 640, w: 1040, h: 1160, k: 0.84, pad: 16 }
export const screenW = Math.round(SCREEN.w * SCREEN.k)
export const screenH = Math.round(SCREEN.h * SCREEN.k)

export const clamp = (v: number): number => Math.max(0, Math.min(1, v))
/** 彈出(回彈)緩動 */
export const back = (t: number): number => {
  const c = 2.2
  const u = clamp(t) - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}
/** 目前是第幾段 */
export function segOf(ms: number): number {
  let s = 0
  STARTS.forEach((a, i) => {
    if (ms >= a) s = i
  })
  return s
}

const svg = (p: string): string => `<svg viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`
export const ICON: Record<string, string> = {
  cube: svg('<path d="M32 8 54 20v24L32 56 10 44V20z M10 20l22 12 22-12 M32 32v24"/>'),
  star: svg('<path d="M32 8l7 15 16 2-12 11 3 17-14-8-14 8 3-17L9 25l16-2z" fill="#fff"/>'),
  spool: svg('<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="8"/>'),
  layers: svg('<path d="M14 48h36 M17 37h30 M22 26h20 M28 15h8"/>'),
  cup: svg('<path d="M18 28h28v28H18z M24 28V10l5-4 3 8v14 M40 28l5-18"/>'),
  vase: svg('<path d="M24 8h16 M27 8c0 12-13 16-13 30 0 10 7 18 11 18h14c4 0 11-8 11-18 0-14-13-18-13-30"/>'),
  phone: svg('<path d="M24 8h24l-8 34H16z M10 52h44 M40 42l8 10"/>'),
  box: svg('<path d="M10 24h44v30H10z M7 14h50v10H7z M26 36h12"/>'),
  leaf: svg('<path d="M12 52C10 26 26 10 54 10c2 28-14 44-38 40 M14 52l26-28"/>'),
  key: svg('<circle cx="22" cy="22" r="13"/><path d="M31 31l22 22 M44 44l7-7"/>'),
  bulb: svg('<path d="M24 44c-6-5-10-10-10-18a18 18 0 0 1 36 0c0 8-4 13-10 18z M25 52h14 M29 59h6"/>'),
}
export const COL: Record<string, [string, string]> = {
  orange: ['#ffb259', '#ff7a2f'],
  teal: ['#4fdcc6', '#0fa595'],
  purple: ['#ad92ff', '#7650ee'],
  pink: ['#ff9cc4', '#f5498c'],
  yellow: ['#ffd84d', '#f7a400'],
  sky: ['#7cc9ff', '#2d8ff0'],
}
export const grad = (c: string): string => `linear-gradient(160deg,${COL[c][0]},${COL[c][1]})`
