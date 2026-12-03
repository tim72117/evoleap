// 宣傳片專用的演員登記:不進公開 bundle(src/studio/ 底下的內容由 vite.config.ts 的 internalBundleGuard 擋著),
// 由研發基地的宣傳影片頁(studio/materials/PromoPage.tsx)import,把演員寫進舞台的登記表(ACTORS 是可改的物件,舞台載入腳本時查它)。
//   kid-life     :孩子生活的三格痛點場景(撲滿、平板、書包)、爸媽嘆氣、收成一點帶出轉折句
//   kid-hub      :小管家 App(存錢、3C 時間、今日行程、習慣打卡),三格與 kid-life 同一組位置(../anchors.ts),做鏡像回呼
//   kid-day-scene:場景,把 kid-life 與 kid-hub 包在同一個世界裡,背景依狀態連續變化(規則表在 actor.ts 的 RULES)
//   kid-reel     :兒童課宣傳片的場景(開場、平板外框與亮點、側後方的書桌鏡頭),真正的兒童課演員疊在平板螢幕上
//   kid-reel-cards:兒童課宣傳片的浮空字卡(這一課學會什麼),排在演員表最後,壓在課程演員上面
//   remote-reel  :「在家用手機遠端使用辦公室電腦上的 Claude Code session」宣傳片(直式 FB Reels;辦公室電腦與手機都用圖形示意,動作 scene)
//   archify-reel :Archify 與 Diagram Design 開源專案宣傳片(直式 FB Reels;全部用圖形模擬專案畫面,動作 scene)
//   trellis-reel :microsoft/TRELLIS.2(單張圖變 3D)介紹片(直式 FB Reels;全部用圖形示意,動作 scene)
//   ai-tools-reel:「文組也能用 AI 寫工具」宣傳片(直式 FB Reels;全部用 SVG 插畫模擬人物與四個自製工具,動作 scene)
//   sheets-reel  :Claude Sheets 三大特色宣傳片(直式 FB Reels,動作 scene)
//   sessions-reel:Claude Code 跨 session 通訊宣傳片(直式 FB Reels;兩個終端機視窗互傳訊息,動作 scene)
//   print3d-promo-back / print3d-promo:「3D 列印」課程宣傳片(直式 FB Reels;背景與課程畫面彩色框在 back、排最前;字卡貼紙格子彩紙在 print3d-promo、排最後;中間是課程演員 print3d-layers、print3d-nametag)
// 腳本:資料庫的 promo/claude-code-remote-reel.json、資料庫的 promo/claude-code-sessions-reel.json、claude-sheets-reel.json、ai-for-everyone-reel.json、資料庫的 promo/archify-reel.json、資料庫的 promo/trellis-reel.json、資料庫的 promo/print3d-reel.json、資料庫的 promo/kid-life.json、kids-free-reel.json(直式為主)
import { ACTORS } from '../../live/actors'
import kidDayScene from './actors/kid-day-scene/actor'
import kidHub from './actors/kid-hub/actor'
import kidLife from './actors/kid-life/actor'
import kidReel from './actors/kid-reel/actor'
import kidReelCards from './actors/kid-reel/learn'
import archifyReel from './actors/archify-reel/actor'
import trellisReel from './actors/trellis-reel/actor'
import sheetsReel from './actors/sheets-reel/actor'
import remoteReel from './actors/remote-reel/actor'
import sessionsReel from './actors/sessions-reel/actor'
import aiToolsReel from './actors/ai-tools-reel/actor'
import voiceReel from './actors/voice-reel/actor'
import doctorReel from './actors/doctor-reel/actor'
import medbagReel from './actors/medbag-reel/actor'
import pickaiReel from './actors/pickai-reel/actor'
import print3dPromo from './actors/print3d-promo/actor'
import print3dPromoBack from './actors/print3d-promo/back'

for (const def of [kidLife, kidHub, kidDayScene, kidReel, kidReelCards, archifyReel, trellisReel, sheetsReel, sessionsReel, remoteReel, aiToolsReel, voiceReel, doctorReel, medbagReel, pickaiReel, print3dPromoBack, print3dPromo]) ACTORS[def.name] = def

/** 宣傳片的場景(格式同 fable/registerActors.ts 的 SCENES,由那裡併進「開發 › 場景」的清單) */
export const PROMO_SCENES: { name: string; title: string; script: string; summary: string }[] = [
  {
    name: kidDayScene.name,
    title: '孩子的一天：從痛點到小管家',
    script: 'lab/scenes/kid-day-scene.json',
    summary: '前景是痛點三格（kid-life）與小管家 App（kid-hub），背景是同一組光斑，依狀態從深藍帶紅光轉成暖米色，交接時不硬切。',
  },
]

if (import.meta.hot) import.meta.hot.accept(() => location.reload())
