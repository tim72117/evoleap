// STL 的下載與選檔(print3d-design 匯出;print3d-nametag 另外在列印時選檔)。檔案只在自己的裝置上,不經過後端。
// 下載和選檔都要真人的點擊才行,所以按鈕不走演員的 press(那是給腳本和互動層轉發步驟用的):
// 點到按鈕就在同一個事件裡處理;腳本的動作只會改狀態,永遠不會觸發下載。

/** 名牌的 STL 大約幾百 KB;再大很多的一定不是 */
export const MAX_BYTES = 5_000_000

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
  stl(): { name: string; data: ArrayBuffer } | null
  /** 讀到的檔案 → 要送出的步驟名稱與提示;壞檔丟中文錯誤 */
  open?(data: ArrayBuffer): { press: string; message: string }
  /** 現在還不能選檔的原因;null = 可以 */
  canOpen?(): string | null
  /** 用看不見的代理元素把步驟名稱送給播放頁 */
  send?(name: string): void
}

/**
 * 接上 root 裡標著 data-file="open|stl" 的按鈕。note 是顯示提示的元素(點一下關掉)。
 * 只在可以操作時呼叫。
 */
export function fileTools(root: HTMLElement, note: HTMLElement, handlers: FileHandlers) {
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = '.stl,model/stl'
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
      const why = handlers.canOpen?.()
      if (why) return say(why)
      picker.value = ''
      picker.click()
      return
    }
    try {
      const stl = handlers.stl()
      if (!stl) return
      download(stl.name, new Blob([stl.data], { type: 'model/stl' }))
      say(`存好了：${stl.name}（在下載的資料夾）`)
    } catch (err) {
      console.warn(err)
      say('沒有成功，請再試一次。', true)
    }
  })
  // 選檔框自己的點擊不要往外傳
  picker.addEventListener('click', (e) => e.stopPropagation())
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0]
    if (!file || !handlers.open) return
    try {
      if (file.size > MAX_BYTES) throw new Error('這個檔案太大了，不是這裡存的 STL。')
      const { press, message } = handlers.open(await file.arrayBuffer())
      if (!root.isConnected) return
      handlers.send?.(press)
      say(message)
    } catch (err) {
      say(err instanceof Error ? err.message : '這個檔案打不開。', true)
    }
  })
}
