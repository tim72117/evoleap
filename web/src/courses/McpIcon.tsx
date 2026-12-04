// MCP 標籤的圖示:一顆空心星芒(AI)。線寬、顏色和清單的其他圖示一致。
export const McpIcon = ({ size = 16, className }: { size?: number; className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3c1.08 5.22 3.78 7.92 9 9-5.22 1.08-7.92 3.78-9 9-1.08-5.22-3.78-7.92-9-9 5.22-1.08 7.92-3.78 9-9z" />
  </svg>
)
