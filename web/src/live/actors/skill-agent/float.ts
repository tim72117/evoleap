// skill-agent 的文件在空間裡慢慢漂:在軌道位置之外再疊一層上下浮動、左右飄移、傾斜、呼吸縮放。
// 全部是時間的純函式(暫停、拖時間軸回放都一樣);回傳「位置 + 旋轉 + 縮放」,SVG 文件和之後的立體文件都能套。
export interface Float {
  /** 位移(viewBox 單位;dy 負的是往上浮) */
  dx: number
  dy: number
  /** 傾斜(度) */
  rot: number
  /** 呼吸縮放(1 上下) */
  scale: number
  /** 浮起的程度 0~1(0 最低、1 最高):腳下的影子照這個縮小變淡 */
  shadow: number
}
/** 振幅與週期(毫秒) */
export const FLOAT = {
  dy: 10,
  dyMs: 3400,
  dx: 6,
  dxMs: 5300,
  rot: 5,
  rotMs: 2900,
  scale: 0.03,
  scaleMs: 4100,
  /** 每份文件錯開的相位(弧度) */
  stagger: 2.4,
  /** 影子在浮到最高時縮小、變淡多少 */
  shadowShrink: 0.2,
  shadowFade: 0.4,
}
const TAU = Math.PI * 2

/**
 * 第 i 份文件在 ms 這一刻的漂浮。amount 是做到幾成(0~1):0 完全不動(被切開、被取走時穩住;偏好減少動態時也是 0)。
 */
export function floatOf(i: number, ms: number, amount = 1): Float {
  const k = Math.min(1, Math.max(0, Number.isFinite(amount) ? amount : 0))
  const t = Number.isFinite(ms) ? ms : 0
  const ph = i * FLOAT.stagger
  const bob = Math.sin((t / FLOAT.dyMs) * TAU + ph)
  return {
    dx: k * FLOAT.dx * Math.sin((t / FLOAT.dxMs) * TAU + ph * 1.7 + 1) + 0,
    dy: -k * FLOAT.dy * bob + 0,
    rot: k * FLOAT.rot * Math.sin((t / FLOAT.rotMs) * TAU + ph * 0.6 + 2) + 0,
    scale: 1 + k * FLOAT.scale * Math.sin((t / FLOAT.scaleMs) * TAU + ph * 1.3),
    shadow: k * (0.5 + 0.5 * bob),
  }
}
