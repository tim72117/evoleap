# 把 rec 腳本改成探針:逐格記錄框內版面(舞台自身座標,不含外層縮放)與舞台在畫面上的位置
import sys,re
src,out=sys.argv[1],sys.argv[2]
s=open(src).read()
a=s.index("if (mode === 'stills')")
b=s.index("console.log(problems.join")
probe='''if (mode === 'probe') {
  const rows = []
  for (let i = 0; i < Math.ceil(15350 / 1000 * FPS); i++) {
    const ms = (i * 1000) / FPS
    rows.push(await page.evaluate((ms) => {
      window.__promo.renderAt(Math.min(ms, window.__promo.duration)); window.__pv(ms)
      const st = document.querySelector('[class*="record-stage"]')
      const sr = st.getBoundingClientRect(), k = sr.width / 1080
      const rel = (el) => { if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return [r.left - sr.left, r.top - sr.top, r.width, r.height].map((v) => Math.round(v / k)) }
      const out = { ms: Math.round(ms), stage: [sr.left, sr.top, sr.width].map((v) => Math.round(v * 100) / 100) }
      for (const A of ['print3d-layers', 'print3d-nametag']) {
        const root = document.querySelector('.A-' + A)
        if (!root || getComputedStyle(root).visibility === 'hidden' || !root.getClientRects().length) continue
        out[A] = { root: rel(root), cls: root.className, kids: [...root.children].map((c) => [c.getAttribute('class'), rel(c)]) }
      }
      return out
    }, ms))
  }
  fs.writeFileSync(path.join(B, process.argv[3]), JSON.stringify(rows))
} else '''
s=s[:a]+probe+s[a:]
open(out,'w').write(s)
