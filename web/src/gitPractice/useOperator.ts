import { useCallback, useEffect, useRef, useState } from 'react'

// 「由某某軟體操作中」:後端的練習場狀態帶最後呼叫工具的 AI 軟體與還剩多久算閒置(server/internal/api/gitsandbox.go)。
// 名稱是軟體自己填的,只當純文字顯示。

export type Operator = { name: string; remainMs: number }

export const operatorText = (name: string): string => `由 ${name || 'AI 工具'} 操作中`

/** name 是 null 代表沒有軟體在操作;see 傳入每次收到的 operator,閒置時間到了自己清掉 */
export function useOperator(): { name: string | null; see: (op: Operator | undefined) => void } {
  const [name, setName] = useState<string | null>(null)
  const timer = useRef(0)
  const see = useCallback((op: Operator | undefined) => {
    window.clearTimeout(timer.current)
    setName(op ? op.name : null)
    if (op) timer.current = window.setTimeout(() => setName(null), op.remainMs)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return { name, see }
}
