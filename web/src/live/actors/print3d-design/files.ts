// 作品的存檔、讀檔、下載(print3d-design 與 print3d-nametag 共用)。存檔就是下載一個檔案到自己的裝置,不經過後端。
// 下載和選檔都要真人的點擊才行,所以按鈕不走演員的 press(那是給腳本和互動層轉發步驟用的):
// 點到按鈕就在同一個事件裡處理;腳本的動作只會改狀態,永遠不會觸發下載。

export type WorkType = 'design' | 'nametag'
const TYPE_NAMES: Record<WorkType, string> = { design: '自己設計的造形', nametag: '名牌吊飾' }
const APP = 'evoleap-print3d'
const VERSION = 1
/** 作品檔只有幾百個位元組;太大的一定不是 */
export const MAX_BYTES = 100_000

export const workText = (type: WorkType, data: object): string => JSON.stringify({ app: APP, type, version: VERSION, data }, null, 2)

/** 作品檔的內容;不是這種作品就丟出給小朋友看的中文說明 */
export function parseWork(text: string, type: WorkType): Record<string, unknown> {
  let file: { app?: unknown; type?: unknown; version?: unknown; data?: unknown }
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('這個檔案讀不懂，可能壞掉了，或不是作品檔。')
  }
  if (!file || typeof file !== 'object' || file.app !== APP) throw new Error('這不是這裡存的 3D 作品檔。')
  if (file.type !== type) {
    const other = TYPE_NAMES[file.type as WorkType]
    throw new Error(other ? `這是「${other}」的作品檔，這裡打不開。` : '這是別種作品的檔案，這裡打不開。')
  }
  if (typeof file.version !== 'number' || file.version > VERSION) throw new Error('這個檔案是比較新的版本存的，請重新整理網頁再試。')
  if (!file.data || typeof file.data !== 'object' || Array.isArray(file.data)) throw new Error('這個作品檔裡面沒有內容。')
  return file.data as Record<string, unknown>
}

/** 檔名:拿掉不能當檔名的字 */
export const safeName = (base: string, ext: string): string => `${base.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim() || '3D作品'}.${ext}`

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // 有些瀏覽器要等一下才讀得到內容
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export type FileHandlers = {
  /** 目前的作品;null = 還沒畫好 */
  save(): { name: string; text: string } | null
  stl(): { name: string; data: ArrayBuffer } | null
  /** 讀到的檔案內容 → 要送出的步驟名稱與提示;壞檔丟中文錯誤 */
  open(text: string): { press: string; message: string }
  /** 用看不見的代理元素把步驟名稱送給播放頁 */
  send(name: string): void
}

/**
 * 接上 root 裡標著 data-file="save|open|stl" 的按鈕。note 是顯示提示的元素(點一下關掉)。
 * 只在可以操作時呼叫。
 */
export function fileTools(root: HTMLElement, note: HTMLElement, handlers: FileHandlers) {
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = '.json,application/json'
  picker.hidden = true
  root.appendChild(picker)

  let timer = 0
  const say = (message: string, bad = false) => {
    note.textContent = message
    note.classList.toggle('is-bad', bad)
    note.hidden = false
    clearTimeout(timer)
    // 提示只給操作的人看,不進時間軸
    timer = window.setTimeout(() => (note.hidden = true), bad ? 9000 : 5000)
  }
  note.addEventListener('click', (e) => {
    e.stopPropagation()
    note.hidden = true
  })

  root.addEventListener('click', (e) => {
    const what = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-file]')?.dataset.file : undefined
    if (!what) return
    e.stopPropagation()
    if (what === 'open') {
      picker.value = ''
      picker.click()
      return
    }
    try {
      if (what === 'save') {
        const work = handlers.save()
        if (!work) return
        download(work.name, new Blob([work.text], { type: 'application/json' }))
        say(`存好了：${work.name}（在下載的資料夾）`)
      } else {
        const stl = handlers.stl()
        if (!stl) return
        download(stl.name, new Blob([stl.data], { type: 'model/stl' }))
        say(`匯出了：${stl.name}`)
      }
    } catch (err) {
      console.warn(err)
      say('沒有成功，請再試一次。', true)
    }
  })
  // 選檔框自己的點擊不要往外傳
  picker.addEventListener('click', (e) => e.stopPropagation())
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0]
    if (!file) return
    try {
      if (file.size > MAX_BYTES) throw new Error('這個檔案太大了，不是作品檔。')
      const { press, message } = handlers.open(await file.text())
      if (!root.isConnected) return
      handlers.send(press)
      say(message)
    } catch (err) {
      say(err instanceof Error ? err.message : '這個檔案打不開。', true)
    }
  })
}
