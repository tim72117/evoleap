// probe-script.mjs 的入口:只把「真函式」集中匯出給 rolldown 打包(不寫第二份邏輯)。
export { actionsOf, checkDemo, checkScenes, planDemo, planScenes, sceneScreen } from '../../src/studio/interactive/demoEngine'
export { fadeShare, isPanelAttention, isPanelSoft, workShare } from '../../src/live/stagePanels'
export { effectiveYield, yieldLook, yieldProgress, yieldShiftPx, yieldStep, yieldTier, YIELD_OFF } from '../../src/live/stageYield'
export { isAiActor } from '../../src/live/aiActors'
export { FLAT } from '../../src/live/flatStage'
export { PANEL_EXT_GAP } from '../../src/live/stageUnits'
