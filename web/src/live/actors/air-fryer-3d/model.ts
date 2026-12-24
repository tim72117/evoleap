// air-fryer-3d 的模型載入:網址白名單、必要節點驗證、40 秒逾時。GLTFLoader 與 meshopt 動態載入,不進主 bundle。
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

export const DEFAULT_MODEL = 'https://storage.googleapis.com/shuttle-voice/3d/airfryer/airfryer.v3.glb'
const ALLOW = 'https://storage.googleapis.com/shuttle-voice/3d/'
const REQUIRED = ['nugget', 'body__shell', 'housing__shell', 'plate__flat__base', 'plate__star__ribs', 'blades__blades', 'coil__tube']
const TIMEOUT_MS = 40000

/** 只接受:同站 .glb 檔名,或 GCS shuttle-voice/3d/ 目錄底下的 .glb;其餘回傳 null */
export function pickModelUrl(q: unknown): string | null {
  if (q === undefined || q === null || q === '') return DEFAULT_MODEL
  if (typeof q !== 'string') return null
  if (/^[\w.-]+\.glb$/.test(q)) return q
  if (q.startsWith(ALLOW) && /\.glb$/.test(q) && !q.includes('..')) return q
  return null
}

/** 缺少的必要節點名稱(空陣列 = 通過) */
export function missingNodes(gltf: GLTF): string[] {
  const names = new Set<string>()
  gltf.scene.traverse((o) => names.add(o.name))
  return REQUIRED.filter((n) => !names.has(n))
}

const cache = new Map<string, Promise<GLTF>>()

/** 載入模型(同一個網址只下載一次;失敗不記住);錯誤訊息是給人看的純文字 */
export function loadModel(url: string, onProgress?: (pct: number) => void): Promise<GLTF> {
  let p = cache.get(url)
  if (!p) {
    p = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ])
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      return new Promise<GLTF>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('逾時（40 秒）。請檢查網路、網址與 CORS：' + url.slice(0, 120))), TIMEOUT_MS)
        loader.load(
          url,
          (g) => {
            clearTimeout(timer)
            const miss = missingNodes(g)
            if (miss.length) reject(new Error('模型缺少零件：' + miss.join('、')))
            else resolve(g)
          },
          (e) => { if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100)) },
          () => { clearTimeout(timer); reject(new Error('讀取失敗（可能是 404、CORS 或檔案損壞）：' + url.slice(0, 120))) },
        )
      })
    })()
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}
