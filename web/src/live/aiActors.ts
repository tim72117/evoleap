// AI 助手類演員的名稱:互動頁、舞台、課程清單徽章依「腳本有沒有 AI 助手」決定行為時用同一份清單。
export const AI_ACTORS: readonly string[] = ['ai-assistant']
export const isAiActor = (name: string | undefined): boolean => !!name && AI_ACTORS.includes(name)

/** 已經移除的演員名稱 → 取代的寫法;腳本寫到就明確報錯(不留別名) */
export const REMOVED_ACTORS: Record<string, string> = {
  'ai-float': '演員 ai-float 已移除:基底、工具內容、展示的 AI 畫面都改成舞台頂層演員(各自寫在 cast,用 stage.with 載入、layout.place 排位、動作用 on 指定演員);AI 助手改用 ai-assistant(見 web/src/live/actors/ai-assistant/INTERFACE.md)',
}
