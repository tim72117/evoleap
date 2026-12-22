// 演員 elephant-trunk:大象鼻子肌肉模擬(教學用簡化模型)。
// 整個原頁面掛成演員:3D 畫面、頂部預設動作列、肌肉控制面板、說明面板、橫切面小圖,學員直接自由操作
// (三段肌肉參數、鼻尖捏合、預設動作、自動示範撿花生、顯示肌肉、橫切面位置;拖曳旋轉、滾輪縮放)。
// 目前沒有腳本動作(kinds 為空),腳本只要 show 它;以後要腳本控制再加。
//
// props:無
// 目標:window
// 畫面大小跟著舞台給的位置(ResizeObserver);位置窄時說明面板收起,用「說明」按鈕展開;three 只有演員出場時才下載。
import { defineActor } from '../../types'
import { markLive } from '../../liveSurface'
import './actor.css'

export default defineActor<never, object, object, undefined, 'window'>({
  name: 'elephant-trunk',
  kinds: [],
  duration: () => 0,

  // 排時間之前先預載場景模組(含 three)
  async load() {
    await import('./scene').catch(() => undefined)
  },

  mount(root) {
    root.classList.add('A-elephant-trunk')
    markLive(root) // 學員隨時可以拖曳、按按鈕:播放中手勢層讓開
    const host = document.createElement('div')
    host.className = 'tr-host'
    root.appendChild(host)
    let dead = false
    let handle: { dispose(): void } | null = null
    import('./scene')
      .then((m) => {
        if (!dead) handle = m.startTrunk(host)
      })
      .catch((e: unknown) => {
        if (dead) return
        const tip = document.createElement('div')
        tip.className = 'tr-tip'
        tip.textContent = '載入失敗：' + (e instanceof Error ? e.message : String(e))
        host.appendChild(tip)
      })
    return {
      render() {},
      target: (name) => (name === 'window' ? root : null),
      destroy() {
        dead = true
        handle?.dispose()
        handle = null
        host.remove()
      },
    }
  },
})
