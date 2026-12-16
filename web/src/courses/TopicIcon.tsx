// 課程主題的彩色小圖示(卡片下方與側欄用)。新主題在這裡加一個;沒有的主題用資料夾。
// 顏色是圖示本身的配色,亮暗色版面都看得清楚,所以直接寫色碼。
const ICONS: Record<string, React.ReactNode> = {
  // 做出自己的軟體:筆電
  software: (
    <>
      <rect x="4" y="4" width="16" height="12" rx="2" fill="#3b82f6" />
      <rect x="6" y="6" width="12" height="8" rx="1" fill="#dbeafe" />
      <path d="M2 17h20l-1.4 2.4a1.5 1.5 0 0 1-1.3.6H4.7a1.5 1.5 0 0 1-1.3-.6z" fill="#64748b" />
      <path d="M9 8.5 7.5 10 9 11.5M15 8.5l1.5 1.5-1.5 1.5M13 8l-2 4" stroke="#1d4ed8" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </>
  ),
  // AI 互動軟體:機器人
  'ai-apps': (
    <>
      <path d="M12 3v3" stroke="#7c3aed" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="3" r="1.8" fill="#f59e0b" />
      <rect x="4" y="6" width="16" height="13" rx="4" fill="#8b5cf6" />
      <rect x="1.5" y="10" width="2.5" height="5" rx="1.2" fill="#6d28d9" />
      <rect x="20" y="10" width="2.5" height="5" rx="1.2" fill="#6d28d9" />
      <circle cx="9" cy="11.5" r="2" fill="#fff" />
      <circle cx="15" cy="11.5" r="2" fill="#fff" />
      <path d="M9 16h6" stroke="#ede9fe" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  // 網頁怎麼運作:地球
  web: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="#38bdf8" />
      <path d="M6 7c2-1 4 0 4 2s-1 2-2 3 0 3-2 3-3-3-2-5zM14 13c2-1 5 0 4 2s-2 4-3.5 4-.5-2-1.5-3 0-2.500 1-3zM13 3.5c2 0 4 1.500 5 3-1 1-3 .5-4-.5s-2-2-1-2.500z" fill="#22c55e" />
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="#0369a1" strokeWidth="1.2" />
    </>
  ),
  // 從做好到上線:火箭
  launch: (
    <>
      <path d="M8 15c-2.5.3-4 2.500-4.5 6 3.500-.5 5.700-2 6-4.500z" fill="#f97316" />
      <path d="M21.500 2.500c-6-.5-11 3-13.500 9.500l4 4c6.500-2.500 10-7.500 9.500-13.500z" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8 12 3.500 11.500 7 7.500l4.500-.3zM12 16l.5 4.500 4-3.500.3-4.500z" fill="#ef4444" />
      <path d="M21.500 2.500c-2.200-.2-4.200.1-6 .9l5.100 5.100c.8-1.800 1.100-3.800.9-6z" fill="#ef4444" />
      <circle cx="14.500" cy="9.500" r="2.200" fill="#38bdf8" stroke="#64748b" strokeWidth="1" />
    </>
  ),
  // Claude Code 工作術:終端機
  'claude-code': (
    <>
      <rect x="2" y="4" width="20" height="16" rx="3" fill="#1f2937" />
      <path d="M2 7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v1.500H2z" fill="#d97757" />
      <path d="m6 11.500 3 2.500-3 2.500" stroke="#f59e0b" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 17h6" stroke="#34d399" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // 給孩子的網頁程式:積木
  kids: (
    <>
      <rect x="3" y="13" width="8.500" height="8" rx="1.500" fill="#ef4444" />
      <rect x="12.500" y="13" width="8.500" height="8" rx="1.500" fill="#3b82f6" />
      <rect x="7.500" y="5" width="9" height="7.500" rx="1.500" fill="#facc15" />
      <path d="M9.500 5V3.500h2V5zm3 0V3.500h2V5zM5 13v-1.200h1.800V13zm13 0v-1.200h-1.800V13z" fill="#f59e0b" />
    </>
  ),
  // 3D 列印:立方體
  print3d: (
    <>
      <path d="m12 2.500 9 4.800-9 4.800-9-4.800z" fill="#fbbf24" />
      <path d="m3 7.300 9 4.800v9.400l-9-4.800z" fill="#f97316" />
      <path d="m21 7.300-9 4.800v9.400l9-4.800z" fill="#ea580c" />
    </>
  ),
  // 如何獲利:金幣
  profit: (
    <>
      <circle cx="12" cy="12" r="9.500" fill="#facc15" stroke="#ca8a04" strokeWidth="1.500" />
      <path d="M15 8.800c-.6-1-1.700-1.500-3-1.500-1.700 0-3 .9-3 2.300 0 3.200 6 1.600 6 4.800 0 1.400-1.300 2.300-3 2.300-1.400 0-2.500-.6-3.100-1.600M12 5.500v13" stroke="#854d0e" strokeWidth="1.600" fill="none" strokeLinecap="round" />
    </>
  ),
}

const FOLDER = (
  <>
    <path d="M2.500 6a2 2 0 0 1 2-2H9l2.500 2.500h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#94a3b8" />
    <path d="M2.500 10h19v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#cbd5e1" />
  </>
)

export function TopicIcon({ topicId, className }: { topicId: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      {ICONS[topicId] ?? FOLDER}
    </svg>
  )
}
