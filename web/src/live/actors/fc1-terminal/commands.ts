// fc1-terminal 指令列(props.commands,選填)的純規則:檢查、什麼時候出現、按下去要演哪些步驟。不認得畫面。
export type CommandStep = Record<string, unknown>
export interface TermCommand {
  /** 學員挑了這個指令要演的步驟:沒寫 on 的是這台終端機自己的(type、print…),寫 on 的交給別的演員,原樣送出 */
  steps: CommandStep[]
  /** 收到的訊號(cast.<代號>.listens)每一項都相等才出現;沒寫 = 一直出現 */
  when?: Record<string, string>
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const own = (s: CommandStep): boolean => s.on === undefined

/** 檢查 props.commands;沒寫回傳空清單(= 沒有指令列)。kinds 是終端機自己會的動作 */
export function checkCommands(value: unknown, kinds: readonly string[]): TermCommand[] {
  if (value === undefined) return []
  const fail = (msg: string): never => {
    throw new Error(`fc1-terminal 的 props.commands${msg}`)
  }
  if (!Array.isArray(value) || !value.length) return fail(' 要是至少一項的清單')
  value.forEach((c: unknown, i) => {
    const at = `[${i}]`
    if (!isObject(c)) return fail(`${at} 要是 { steps, when? }`)
    for (const k of Object.keys(c)) if (k !== 'steps' && k !== 'when') fail(`${at} 不認得「${k}」(只有 steps、when)`)
    if (!Array.isArray(c.steps) || !c.steps.length || !c.steps.every(isObject)) return fail(`${at}.steps 要是至少一步的清單`)
    for (const s of c.steps as CommandStep[]) if (own(s) && !('layout' in s) && !kinds.some((k) => k in s)) fail(`${at}.steps:沒寫 on 的步驟要是終端機的動作(${kinds.join('、')})`)
    if (!ownText(c as unknown as TermCommand)) fail(`${at}.steps 要有一步終端機自己的 type(指令列顯示它)`)
    if (c.when !== undefined && (!isObject(c.when) || !Object.values(c.when).every((v) => typeof v === 'string'))) fail(`${at}.when 要是 { 訊號代號: 文字 }`)
  })
  return value as TermCommand[]
}

/** 指令列上顯示的文字:這台終端機自己要打的指令 */
export const ownText = (c: TermCommand): string => c.steps.flatMap((s) => (own(s) && typeof s.type === 'string' ? [s.type] : [])).join('\n')

/** 目前收到的訊號下,看得到的指令(回傳在 commands 裡的位置) */
export const availableCommands = (commands: readonly TermCommand[], signals: Record<string, unknown>): number[] =>
  commands.flatMap((c, i) => (Object.entries(c.when ?? {}).every(([k, v]) => signals[k] === v) ? [i] : []))

export const commandPress = (index: number): string => `ft:run:${index}`

/** 按鈕名稱 → 要演的步驟;自己的指令整行貼上(學員挑的,不逐字打)。不是指令列的按鈕回傳 null */
export function pressCommand(commands: readonly TermCommand[], name: string): CommandStep[] | null {
  const m = /^ft:run:(\d+)$/.exec(name)
  const command = m ? commands[Number(m[1])] : undefined
  return command ? command.steps.map((s) => (own(s) && typeof s.type === 'string' ? { ...s, paste: true } : { ...s })) : null
}
