// player 的介面文字(繁中,基準)。英文在 ../en/player.ts,鍵要一模一樣。
// 教學畫面播放器的外框與控制列(live/shell.ts)、互動版上課頁(studio/interactive/)。
export const player = {
  // ---------- 播放器外框(live/shell.ts) ----------
  region: (title: string) => `影片播放器:${title}`,
  play: '播放',
  pause: '暫停',
  replay: '重播',
  progress: '播放進度',
  mute: '靜音',
  unmute: '取消靜音',
  captions: '字幕',
  speed: '播放速度',
  fullscreen: '全螢幕',
  exitFullscreen: '離開全螢幕',
  rotateHint: '把手機轉成橫向可以看得更清楚',
  /** 雙擊快轉/倒退時的提示:sign 是「+」或「−」 */
  seekBy: (sign: string, seconds: number) => `${sign}${seconds} 秒`,
  // 練習點(腳本的 stop)
  stopEyebrow: '停一下',
  stopTitle: '換你試試',
  stopBack: '再看一次這段',
  stopGo: '完成了，繼續',
  /** 章節名稱:學員回答後插進時間軸的段落(腳本裡的名稱固定是「你的回答」) */
  chapterName: (label: string) => label,
  // ---------- AI 對話框與浮動工具列(live/aiDock.ts、live/stage.ts) ----------
  aiMenuLabel: '要對 AI 說的話',
  aiPlaceholder: '點一下，選要對 AI 說的話',
  aiBusy: 'AI 還在處理上一件事，等它做完再選。',
  aiEmpty: '現在沒有要問 AI 的事，先看看畫面。',
  floatTools: '浮動工具',
  toolbarCollapse: '收合工具列',
  toolbarExpand: '展開工具列',
  // ---------- 宣傳影片(record/PromoPlayer.tsx) ----------
  promoTitle: '宣傳影片',
  promoFailed: (msg: string) => `無法播放：${msg}`,


  // ---------- 互動版上課頁(studio/interactive/InteractiveScenePage.tsx 等) ----------
  scene: {
    resume: '離開互動',
    next: '下一段',
    start: '開始播放',
    playingMark: '播放中',
    playingHere: (label: string) => `${label}(正在播放,點回來繼續)`,
    loadError: '無法載入場景：',
    actorLoadError: '無法載入演員：',
    shrink: '縮小播放器',
    rotateBack: '把手機轉成直的，就會回到直式',
    mcpOn: 'AI 工具已連線(點一下看設定)',
    mcpOff: '連接 AI 工具(遠端 MCP)',
    mcpDialogOn: 'AI 工具已連線',
    mcpDialogIdle: '還沒連接 AI 工具。連接後,可以用你的 Claude 一起操作這個練習。',
    mcpDialogLogin: '登入後,才能連接 AI 工具。',
    mcpConnect: '連接 AI 工具',
    mcpManage: '查看設定',
    mcpSignIn: '登入',
    mcpClose: '關閉',
    mcpStepInstall: '在終端機執行,幫 Claude Code 加上連接器:',
    mcpStepAuth: (email: string) => `在 Claude Code 輸入 /mcp,選 evoleap 授權,用 ${email} 登入並按「同意」。`,
    mcpStepAsk: '停在這個互動區,跟 Claude 說:「先看 practice_current_lesson,再照它的說明操作這一課的練習。」',
    mcpCopy: '複製',
    mcpCopied: '已複製',
    mcpCopyFailed: '複製失敗',
    mcpNote: (url: string) => `其他支援遠端 MCP(HTTP)的工具,網址填 ${url}。同時開著多個課程分頁時,以最後開啟、切回或點按的那一頁為準。`,
    submit: '送出',
    yourTurn: '換你回答',
    yourTurnHands: '換你動手',
    skip: '略過，繼續看',
  },
}
