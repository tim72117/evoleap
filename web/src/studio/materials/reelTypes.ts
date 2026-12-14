// 錄 Reel 頁(ReelPage.tsx)與開發站外掛(web/viteReelRecorder.ts)共用的型別

export type ReelSource = 'local' | 'prod'

export type ReelJob = {
  status: 'running' | 'done' | 'error'
  script: string
  source: ReelSource
  /** 錄製工具輸出的最後幾行 */
  log: string[]
  startedAt: number
  endedAt?: number
  /** 完成後的檔名(recordings/promo/ 底下) */
  mp4?: string
  srt?: string
  error?: string
}
