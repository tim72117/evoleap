s=open('rec3.mjs').read()
a=s.index("if (mode === 'stills')"); b=s.index("console.log(problems.join")
s=s[:a]+'''for (const ms of [3000, 8333, 8500]) console.log(ms, await page.evaluate((ms) => { window.__promo.renderAt(ms); return [...document.querySelectorAll('.A-print3d-layers, .A-print3d-nametag')].map((el) => { const chain = []; for (let e = el; e && !String(e.className).includes('record-stage'); e = e.parentElement) chain.push([String(e.className).slice(0, 40), e.getAttribute('style')]); return chain }) .map((c) => JSON.stringify(c)).join('\\n') }, ms))
'''+s[b:]
open('p2.mjs','w').write(s)
