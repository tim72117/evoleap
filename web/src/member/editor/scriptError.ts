// 腳本載入錯誤的解析:把舞台丟出來的一長串原始字串,拆成「第幾步、哪位演員的哪個動作、白話說明、建議」。
//
// 【錯誤字串格式的來源】web/src/live/stage.ts 的 where():
//     第 N 步 <該步 JSON 的前 80 字>:<訊息>
// 訊息本身常是「演員代號:動作:說明」(例如 svg:draw:use「f1」的 ref 要是已經 define 的範本…),
// 演員表的錯誤則是「演員表「X」的 props:…」,回應步驟是「回應的第 N 步…」。
// 前端載入失敗時 loaded.error 就是這串字(頁面再自己加「載入失敗:」前綴)。
// 注意 JSON 片段超過 80 字會被硬切(可能切在字串或數字中間),所以邊界要靠「能 JSON.parse 的前綴 + 冒號」
// 或「剛好第 80 字後的冒號」來判斷。舞台引擎的訊息格式不動,只在這裡解析。
//
// 【怎麼增加規則】在下面的 RULES 陣列加一筆 { id, test: 正則(比對乾淨的 message), hint: (ctx, m) => 白話建議 }。
// 第一個比對到的規則生效;每條規則的註解寫一個範例字串方便對照。沒比對到就用通用提示。
import { useMemo } from 'react'
import { useEditor } from './editorStore'

export type ScriptErrorKind = 'step' | 'cast' | 'syntax' | 'other'

export interface ParsedScriptError {
  raw: string
  kind: ScriptErrorKind
  /** 第幾步(1 起算) */
  step?: number
  /** 該步 JSON 片段(超過 80 字會被截斷) */
  snippet?: string
  actor?: string
  action?: string
  /** 去掉「第 N 步 {…}:」與「演員:動作:」前綴後的說明 */
  message: string
  hint?: string
  fixes?: { defineAt?: number; ref?: string }
}

export interface ScriptLike {
  cast?: Record<string, unknown>
  steps?: unknown[]
}

interface RuleCtx {
  step?: number
  snippet?: string
  actor?: string
  action?: string
  script?: ScriptLike
  fixes: NonNullable<ParsedScriptError['fixes']>
}
interface Rule {
  id: string
  test: RegExp
  hint: (c: RuleCtx, m: RegExpExecArray) => string
}

/** 從 snippet 抓某個欄位的字串值("ref":"fox") */
function field(snippet: string | undefined, key: string): string | undefined {
  return snippet ? new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`).exec(snippet)?.[1] : undefined
}

/** 找哪一步的 define 含這個範本名稱(1 起算) */
function findDefine(script: ScriptLike | undefined, name: string): number | undefined {
  const steps = script?.steps ?? []
  for (let i = 0; i < steps.length; i++) {
    const d = (steps[i] as Record<string, unknown> | null)?.define
    if (d && typeof d === 'object' && !Array.isArray(d) && name in (d as object)) return i + 1
  }
  return undefined
}

const RULES: Rule[] = [
  {
    // 例:use「f1」的 ref 要是已經 define 的範本(目前有:沒有)
    id: 'svg-ref-not-defined',
    test: /use「[^」]*」的 ref 要是已經 define 的範本/,
    hint: (c) => {
      const ref = field(c.snippet, 'ref')
      if (!ref) return '這一步用了還沒 define 的範本。請先用 define 步驟定義範本,再 draw。'
      c.fixes.ref = ref
      const at = findDefine(c.script, ref)
      if (at && c.step && at > c.step) {
        c.fixes.defineAt = at
        return `樣板「${ref}」在第 ${at} 步才定義,請把 define 移到第 ${c.step} 步之前。`
      }
      if (at) {
        c.fixes.defineAt = at
        return `樣板「${ref}」在第 ${at} 步已有 define,但那一步可能沒生效或名稱不一致,請檢查 define 的範本名稱與順序。`
      }
      return `找不到 define「${ref}」,請先新增一個 define 步驟定義這個範本,並放在這一步之前。`
    },
  },
  {
    // 例:演員表裡沒有「fox」
    id: 'cast-missing',
    test: /演員表裡沒有「([^」]+)」/,
    hint: (_c, m) => `演員表(cast)裡沒有「${m[1]}」。請把它加進 cast,或把這一步的 on / show / hide / move 改成已有的演員代號。`,
  },
  {
    // 例:沒有演員會這個動作
    id: 'no-actor-for-action',
    test: /沒有演員會這個動作/,
    hint: () => '演員表中沒有任何演員會這個動作。請檢查動作名稱有沒有打錯,可看右側「角色預覽」的動作清單,或用 MCP live_list_actors 查詢。',
  },
  {
    // 例:a、b 都會這個動作,請用 "on" 指定演員
    id: 'ambiguous-actor',
    test: /(.+) 都會這個動作,請用 "on" 指定演員/,
    hint: (_c, m) => `${m[1]} 都會這個動作。請在這一步加上 "on": "演員代號" 指定由誰演。`,
  },
  {
    // 例:browser:要寫 props.site(src/content/…)
    id: 'props-missing-field',
    test: /要寫 props\.(\w+)/,
    hint: (_c, m) => `演員表這位演員缺少 props.${m[1]}。請到 cast 面板(腳本 JSON 的 cast 區)或「屬性」頁補上。`,
  },
  {
    // 例:角色台詞有配音時,同一步不能再寫 narration
    id: 'line-with-narration',
    test: /同一步不能再寫 narration/,
    hint: () => '這一步有角色台詞(配音),就不能再寫 narration。請刪掉 narration,或把旁白拆到另一步。',
  },
  {
    // 例:cast「a」的 listens 指到「b」…
    id: 'listens',
    test: /listens/,
    hint: () => '演員之間的訊號設定(listens)對不上。請檢查 cast 裡 listens 指到的演員是否會發訊號、接收者是否會接收。',
  },
  {
    // 例:svg:draw:每個形狀要是物件 / 形狀要有 id
    id: 'svg-shape',
    test: /形狀|範本|define 要寫成/,
    hint: () => '圖形(svg)的資料格式不對。請檢查每個形狀是否有 id、type,以及 define 是否寫成 { "範本名稱": [形狀, …] }。',
  },
]

const GENERIC_STEP_HINT = '請對照這一步的內容與訊息修正。建議用 live_update_step 改這一步,不要整份腳本重寫。'

/** 抓「第 N 步 」後面的 JSON 片段與訊息 */
function splitSnippet(rest: string): { snippet: string; message: string } {
  const max = Math.min(80, rest.length)
  // 片段本身不長於 80 字時是完整 JSON:找能 parse 且後面接冒號的最長前綴
  for (let len = max; len > 0; len--) {
    if (rest[len] !== ':' && len !== rest.length) continue
    const part = rest.slice(0, len)
    if (!/^[{[]/.test(part)) break
    try {
      JSON.parse(part)
      return { snippet: part, message: rest.slice(len + 1) }
    } catch {
      /* 繼續找較短的 */
    }
  }
  // 被截斷的片段:剛好 80 字之後的冒號
  if (rest.length > 80 && rest[80] === ':') return { snippet: rest.slice(0, 80), message: rest.slice(81) }
  // 保底:第一個「}:」或「]:」之後
  const m = /[}\]]:/.exec(rest)
  if (m) return { snippet: rest.slice(0, m.index + 1), message: rest.slice(m.index + 2) }
  const c = rest.indexOf(':')
  return c >= 0 ? { snippet: rest.slice(0, c), message: rest.slice(c + 1) } : { snippet: '', message: rest }
}

export function parseScriptError(raw: string, script?: ScriptLike): ParsedScriptError {
  let text = raw.trim().replace(/^載入失敗[::]\s*/, '')
  const fixes: RuleCtx['fixes'] = {}
  let kind: ScriptErrorKind = 'other'
  let step: number | undefined
  let snippet: string | undefined
  let message = text

  const stepM = /^(回應的)?第 (\d+) 步 ?/.exec(text)
  if (stepM) {
    kind = 'step'
    step = Number(stepM[2])
    const sp = splitSnippet(text.slice(stepM[0].length))
    snippet = sp.snippet || undefined
    message = sp.message
  } else if (/^演員表「[^」]*」的 props[::]|^cast「|^演員「|^找不到演員|^腳本需要 cast|^layout\.place/.test(text)) {
    kind = 'cast'
    const pm = /^演員表「([^」]*)」的 props[::]\s*/.exec(text)
    if (pm) {
      message = text.slice(pm[0].length)
    }
  } else if (/JSON|Unexpected (token|end)|position \d+|語法/.test(text)) {
    kind = 'syntax'
  }

  // 「演員:動作:」或「演員:」前綴
  let actor: string | undefined
  let action: string | undefined
  const pre = /^([A-Za-z][\w-]*):(?:([A-Za-z][\w-]*):)?(?=\S)/.exec(message)
  if (pre && kind !== 'syntax') {
    actor = pre[1]
    action = pre[2]
    message = message.slice(pre[0].length)
  }
  if (kind === 'cast') {
    const pm = /^演員表「([^」]*)」的 props/.exec(text)
    if (pm) actor = pm[1]
  }
  message = message.trim()

  const ctx: RuleCtx = { step, snippet, actor, action, script, fixes }
  let hint: string | undefined
  for (const r of RULES) {
    const m = r.test.exec(message)
    if (m) {
      hint = r.hint(ctx, m)
      break
    }
  }
  if (!hint) {
    if (kind === 'step') hint = GENERIC_STEP_HINT
    else if (kind === 'cast') hint = '請檢查腳本 JSON 的 cast(演員表)設定,或到「屬性」頁修正這位演員的 props。'
    else if (kind === 'syntax') hint = '腳本不是合法的 JSON(逗號、引號或括號可能漏了)。請修正語法後再套用。'
  }
  return { raw, kind, step, snippet, actor, action, message, hint, fixes: Object.keys(fixes).length ? fixes : undefined }
}

/** 短標題:「第 N 步出錯」/「演員表設定有誤」/「腳本格式有誤」/「腳本載入失敗」 */
export function errorTitle(e: ParsedScriptError): string {
  if (e.kind === 'step' && e.step) return `第 ${e.step} 步出錯`
  if (e.kind === 'cast') return '演員表設定有誤'
  if (e.kind === 'syntax') return '腳本格式有誤'
  return '腳本載入失敗'
}

/** 從 editorStore 的 loaded.error 與 script 推導目前的解析結果(沒有錯誤是 null) */
export function useScriptError(): ParsedScriptError | null {
  const error = useEditor((s) => s.loaded?.error)
  const script = useEditor((s) => s.script)
  return useMemo(() => (error ? parseScriptError(error, script ?? undefined) : null), [error, script])
}
