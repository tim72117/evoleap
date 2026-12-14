import type { JSX } from 'react'
import { Navigate } from 'react-router-dom'
import { ActorsPage } from '../actors/ActorsPage'
import { InteractiveScenePage } from '../interactive/InteractiveScenePage'
import { ActorInteractionPage } from './ActorInteractionPage'
import { AiTipsPage } from './AiTipsPage'
import { AiScenariosPage } from './AiScenariosPage'
import { KidsXrayLivePage } from '../kids/KidsXrayLivePage'
import { FableTrialPage } from '../fable/FableTrialPage'
import { ScenesPage } from '../fable/ScenesPage'
import { LiveScriptPage } from '../live/LiveScriptPage'
import { MathSharePage } from './MathSharePage'
import { MathAreaPage } from './MathAreaPage'
import { MathFractionPage } from './MathFractionPage'
import { Print3dPage } from './print3d/Print3dPage'
import { BoxSizePage } from '../box-size/BoxSizePage'
import { PictureBookPage } from './PictureBookPage'
import { PortraitPage } from './PortraitPage'
import { PracticePage } from '../practice/PracticePage'
import { AgentStudioPage } from '../agent-studio/AgentStudioPage'
import { DocsPage } from './DocsPage'
import { VisualsPage } from './VisualsPage'
import { MembersPage } from './MembersPage'

// 課程 ai-tips 與數學與創客;開發 visuals、portrait(直式舞台)、actor-interaction（演員互動：構想、showcase 演員展示、scene 互動教學場景、push 把演員推到主畫面、static 靜態演員）等;構想 ai-scenarios(AI 自動化情境清單)。
export const proposalRoutes: { path: string; element: JSX.Element }[] = [
  { path: '/studio', element: <Navigate to="/studio/docs" replace /> },
  { path: '/studio/members', element: <MembersPage /> },
  { path: '/studio/docs', element: <DocsPage /> },
  { path: '/studio/ai-scenarios', element: <AiScenariosPage /> },
  { path: '/studio/actor-interaction', element: <ActorInteractionPage /> },
  { path: '/studio/actor-interaction/showcase', element: <ActorsPage /> },
  { path: '/studio/actor-interaction/scene', element: <InteractiveScenePage key="bakery" script="demo/interactive-bakery.json" pageTitle="互動教學場景" back={{ to: '/studio/actor-interaction', label: '← 演員互動' }} /> },
  { path: '/studio/actor-interaction/static', element: <InteractiveScenePage key="actor-static" script="demo/interactive-l0-claude.json" pageTitle="互動場景：靜態演員" interaction="static" back={{ to: '/studio/actor-interaction', label: '← 演員互動' }} /> },
  { path: '/studio/actor-interaction/push', element: <InteractiveScenePage key="actor-push" script="demo/interactive-l0-claude.json" pageTitle="互動場景：把演員推到主畫面" interaction="stage" back={{ to: '/studio/actor-interaction', label: '← 演員互動' }} /> },
  { path: '/studio/ai-tips', element: <AiTipsPage /> },
  // 網頁運作知識的試做:單元 5 的 5.1 開發者工具(序章、1.1–3.4 已是課程,在 /courses/web,在 /courses/web),腳本在 資料庫的 web/
  ...(['5.1'] as const).map((id) => ({
    path: `/studio/web-basics/${id.replace('.', '-')}`,
    element: <InteractiveScenePage key={`web-${id}`} script={`web/${id}.json`} pageTitle={`網頁運作知識 ${id} 試做`} back={{ to: '/studio/visuals', label: '← 研發基地' }} />,
  })),
  // L2 基礎的試做,腳本在 資料庫的 vibe-coding/(4.x 試做在 vibe-coding/trial/)
  ...(['4.1', '4.2', '4.3', '15.1', '15.2', '15.3'] as const).map((id) => ({
    path: `/studio/vibe-coding/${id.replace('.', '-')}`,
    element: <InteractiveScenePage key={`vibe-${id}`} script={`vibe-coding/${id.startsWith('4.') ? 'trial/' : ''}${id}.json`} pageTitle={`L2 基礎 ${id} 試做`} back={{ to: '/studio/visuals', label: '← 研發基地' }} />,
  })),
  { path: '/studio/kids-web/xray', element: <KidsXrayLivePage /> },
  // 環境教育「清疏水筆仔」試做,腳本在 資料庫的 mangrove/1.1.json
  { path: '/studio/mangrove-lesson', element: <InteractiveScenePage key="mangrove-1-1" script="mangrove/1.1.json" pageTitle="清疏水筆仔 試做" interaction="static" back={{ to: '/studio/visuals', label: '← 研發基地' }} /> },
  // 大象課程「種子的搬運工」試作,腳本在資料庫的 elephant/7.json
  { path: '/studio/elephant-lesson', element: <InteractiveScenePage key="elephant-7" script="elephant/7.json" pageTitle="大象的世界 · 種子的搬運工 試作" interaction="static" back={{ to: '/studio/visuals', label: '← 研發基地' }} /> },
  { path: '/studio/visuals', element: <VisualsPage /> },
  { path: '/studio/portrait', element: <PortraitPage /> },
  { path: '/studio/picture-book', element: <PictureBookPage /> },
  { path: '/studio/math-fraction', element: <MathFractionPage /> },
  { path: '/studio/math-area', element: <MathAreaPage /> },
  { path: '/studio/math-share', element: <MathSharePage /> },
  { path: '/studio/print3d', element: <Print3dPage /> },
  { path: '/studio/box-size', element: <BoxSizePage /> },
  { path: '/studio/practice', element: <PracticePage /> },
  // 開發 › 虛擬開發介面:模擬請 AI Agent 開發軟體(試作,先用在兒童)
  { path: '/studio/agent-studio', element: <AgentStudioPage /> },
  // 畫面試作:從做好到上線 0.1 不用字卡、全用場景與動畫演(演員只登記給這一頁,腳本在 資料庫的 fable/)
  { path: '/studio/fable-trial', element: <FableTrialPage /> },
  // 開發 › 場景:背景依狀態自動變化的場景(試作)
  { path: '/studio/scenes', element: <ScenesPage /> },
  // 開發 › 即時腳本:AI 透過 MCP(evoleap mcp)改後端的臨時腳本,這一頁即時演出(server/internal/api/livescript.go)
  { path: '/studio/live-script', element: <LiveScriptPage /> },
  // 開發 › Git 練習場:已開放給會員,頁面搬到公開路徑(gitPractice/)
  { path: '/studio/git-sandbox', element: <Navigate to="/practice/git" replace /> },
]
