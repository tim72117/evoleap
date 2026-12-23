// object-3d 的模型載入(選用的 .glb):網址白名單、40 秒逾時。GLTFLoader 動態載入,不進主 bundle。
import type { Group } from 'three'

const ALLOW = 'https://storage.googleapis.com/shuttle-voice/3d/'
const TIMEOUT_MS = 40000

/** 只接受:同站 .glb 檔名,或 GCS shuttle-voice/3d/ 目錄底下的 .glb;沒寫回 undefined;其餘回 null */
export function pickModelUrl(q: unknown): string | null | undefined {
  if (q === undefined || q === null || q === '') return undefined
  if (typeof q !== 'string') return null
  if (/^[\w.-]+\.glb$/.test(q)) return q
  if (q.startsWith(ALLOW) && /\.glb$/.test(q) && !q.includes('..')) return q
  return null
}

const cache = new Map<string, Promise<Group>>()

/** 載入模型(同一個網址只下載一次;失敗不記住);錯誤訊息是給人看的純文字 */
export function loadModel(url: string): Promise<Group> {
  let p = cache.get(url)
  if (!p) {
    p = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ])
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      return new Promise<Group>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('逾時(40 秒)。請檢查網路、網址與 CORS:' + url.slice(0, 120))), TIMEOUT_MS)
        loader.load(
          url,
          (g) => {
            clearTimeout(timer)
            resolve(g.scene)
          },
          undefined,
          () => {
            clearTimeout(timer)
            reject(new Error('讀取失敗(可能是 404、CORS 或檔案損壞):' + url.slice(0, 120)))
          },
        )
      })
    })()
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}
