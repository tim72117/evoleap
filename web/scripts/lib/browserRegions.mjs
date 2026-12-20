// browser 演員的 region 改寫(規則同 src/live/browserRegions.ts,那份給前端用,這份給腳本檢查工具用;
// src/live/browserRegions.test.ts 檢查兩邊結果一致)。改規則時兩份一起改。
export const BROWSER_REGIONS = { page: 'browser', tabs: 'env-tabs', devtools: 'devtools', console: 'ads-console' }
// 已經併入 browser 的演員名稱(同 src/live/browserRegions.ts 的 MERGED_INTO_BROWSER)
export const MERGED_INTO_BROWSER = { devtools: 'devtools' }
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)

export function resolveBrowserSpec(spec) {
  if (typeof spec.actor === 'string' && spec.actor in MERGED_INTO_BROWSER) {
    const region = MERGED_INTO_BROWSER[spec.actor]
    throw new Error(`演員「${spec.actor}」已經併入 browser:請改寫成 { "actor": "browser", "props": { "region": "${region}", …原本的 props } }`)
  }
  if (spec.actor !== 'browser' || !isObject(spec.props) || !('region' in spec.props)) return spec
  const { region, ...rest } = spec.props
  if (typeof region !== 'string' || !(region in BROWSER_REGIONS)) {
    throw new Error(`browser 的 region 只能是 ${Object.keys(BROWSER_REGIONS).join('、')}(目前是 ${JSON.stringify(region)})`)
  }
  return { ...spec, actor: BROWSER_REGIONS[region], props: rest }
}

export function resolveBrowserScript(script) {
  const walk = (v) => {
    if (Array.isArray(v)) {
      let out = null
      v.forEach((x, i) => {
        const r = walk(x)
        if (r !== x) (out ??= [...v])[i] = r
      })
      return out ?? v
    }
    if (!isObject(v)) return v
    let out = null
    for (const [k, x] of Object.entries(v)) {
      const r = walk(x)
      if (r !== x) (out ??= { ...v })[k] = r
    }
    return resolveBrowserSpec(out ?? v)
  }
  return walk(script)
}
