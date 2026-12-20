// 舞台掛在哪個 root:外殼(shell.destroy)卸載時用它一處銷毀舞台,不用每個呼叫端自己接。
// 獨立成檔是為了外殼不必 import 整個舞台引擎,也方便在沒有 DOM 的測試裡驗證行為。

type Destroyable = { destroy(): void }

const byRoot = new WeakMap<object, Destroyable>()

/** createStage 建好舞台時登記(同一個 root 重建時,新的覆蓋舊的) */
export function registerStage(root: object, stage: Destroyable): void {
  byRoot.set(root, stage)
}

/** 銷毀掛在這個元素上的舞台:沒有登記、或已經銷毀過都安全(可重複呼叫) */
export function destroyStageOf(root: object): void {
  const stage = byRoot.get(root)
  byRoot.delete(root)
  stage?.destroy()
}
