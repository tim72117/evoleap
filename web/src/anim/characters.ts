// 內建角色:資料在 data/characters/*.json(原創)。專案自己的角色放 web/art/anim/characters/,由 MCP / CLI 依名稱載入。
import dotData from './data/characters/dot.json' with { type: 'json' }
import ganData from './data/characters/gan.json' with { type: 'json' }
import type { Character } from './types.ts'

export const BUILTIN: Record<string, Character> = { dot: dotData as unknown as Character, gan: ganData as unknown as Character }
