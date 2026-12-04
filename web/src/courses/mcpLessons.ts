// 有接 MCP 的課(課程清單把「互動」標籤換成「MCP」)。伺服器那邊對應的是 server/internal/api/gitsandbox.go 的 gitScenes
// (課程場景的 place);新增一門課接 MCP 時,兩邊都加。key 是「課程 id/課號」。
const MCP_LESSONS: ReadonlySet<string> = new Set(['launch/0.3'])

export const hasMcp = (course: string, lesson: string): boolean => MCP_LESSONS.has(`${course}/${lesson}`)

/** 練習區上方那一列的 MCP 圖示(插頭);課程清單的 MCP 標籤用 McpIcon.tsx 的星芒 */
export const MCP_ICON = 'M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z'
