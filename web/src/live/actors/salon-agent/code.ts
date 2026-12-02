// 「程式」分頁顯示的節錄,內容抄自 onagent 的沙龍案例與 CLI skill,「…」是省略的部分:
//   TOOL:support-app-tools.yaml 的 check_availability,改成 onagent tool create 吃的單一工具檔格式(沒有清單的 - 與那一層縮排)
//   HANDLER:SupportDemo.tsx 的 AgentBridge 與 check_availability 的 defineTool
//   STEPS:packages/claude-skill 的 README 與 skill/SKILL.md 的指令(<appId> 等要換成自己的值)
import type { Mark } from './salon'

type Line = { text: string; part?: Mark }
const part = (p: Mark | undefined, block: string): Line[] => block.split('\n').map((text) => ({ text, part: p }))

export const TOOL: Line[] = [
  ...part('name', 'name: check_availability'),
  ...part(
    'description',
    `description: >
  Looks up which appointment slots are open or already booked. Call
  this whenever the visitor asks about a stylist's availability,
  what times are open, or wants to see the schedule — not for
  questions unrelated to booking. …`,
  ),
  ...part(undefined, 'kind: query'),
  ...part(
    'parameters',
    `parameters:
  type: object
  properties:
    date:
      type: string
      description: >
        Optional. An exact date, as YYYY-MM-DD, to narrow the search
        to just that day — …
    stylist:
      type: string
      description: >
        Optional. A stylist's name (e.g. "Amy") to narrow the search
        to just their slots. …`,
  ),
]

export const HANDLER = `const bridge = new AgentBridge({
  url: WS_URL, appId: APP_ID, apiKey: API_KEY, …
  tools: [
    defineTool(
      'check_availability',
      (raw) => {            // 檢查參數
        const args = raw as { date?: unknown; stylist?: unknown }
        …
        return { date: dateMatch?.isoDate, stylist: stylistMatch }
      },
      ({ date, stylist }) => {   // 在頁面上執行
        const days = date
          ? weekRef.current.filter((d) => d.isoDate === date)
          : weekRef.current
        const slots = …
        const result = { slots }
        …
        return result
      },
    ),
    …
  ],
})
…
bridge.prompt(text)`

export const STEPS: { title: string; cmd: string; note: string }[] = [
  { title: '安裝 CLI', cmd: 'npx claude-skill-onagent', note: '執行檔放在技能資料夾的 bin/，不在 PATH；下面的 onagent 換成那個路徑' },
  { title: '登入', cmd: 'onagent login --web', note: '在瀏覽器登入你的帳號' },
  { title: '建立 app', cmd: 'onagent app create <appId>', note: '你的軟體在 onagent 上的身分' },
  { title: '推上工具', cmd: 'onagent tool create <appId> <tool.yaml>', note: '一個檔案描述一個工具' },
  { title: '發 API key', cmd: 'onagent key issue <appId>', note: '明文只顯示一次，要收好' },
  { title: '設定 origin', cmd: 'onagent app origin set <appId> <origin>', note: '沒設定，連線會被拒絕' },
]
