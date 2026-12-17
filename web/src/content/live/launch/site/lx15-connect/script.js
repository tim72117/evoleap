var guide = document.getElementById('guide')
var rows = document.getElementById('rows')
var msg = document.getElementById('msg')
var NEXT = [['A', '@', '198.51.100.11'], ['A', '@', '198.51.100.12'], ['A', '@', '198.51.100.13'], ['A', '@', '198.51.100.14'], ['CNAME', 'www', 'your-name.github.io']]
var added = 0
function stage() { return guide.getAttribute('data-bw-stage') }
function ready() { return !rows.querySelector('[data-old]') && added === NEXT.length }
function paint() {
  document.getElementById('save').classList.toggle('off', !ready())
  if (stage() === 'plan') return
}
function cell(t) { var td = document.createElement('td'); td.textContent = t; return td }
guide.addEventListener('click', function (e) {
  if (e.target.closest('[data-ai]')) {
    // AI 給完值:換你貼;AI 查完:結束
    var next = { plan: 'paste', verify: 'end' }[stage()]
    if (next) guide.setAttribute('data-bw-stage', next)
    return
  }
  var del = e.target.closest('.del')
  if (del) { var tr = del.closest('tr'); tr.parentNode.removeChild(tr); msg.textContent = '已刪除一筆'; return paint() }
  if (e.target.closest('#paste')) {
    if (added >= NEXT.length) return
    var n = NEXT[added++]
    var tr2 = document.createElement('tr'); tr2.className = 'new'
    var td = document.createElement('td'); var b = document.createElement('b'); b.className = 't'; b.textContent = n[0]; td.appendChild(b)
    tr2.appendChild(td); tr2.appendChild(cell(n[1])); tr2.appendChild(cell(n[2])); tr2.appendChild(cell('300')); tr2.appendChild(cell(''))
    rows.insertBefore(tr2, rows.querySelector('.keep'))
    msg.textContent = '已貼上 ' + added + ' / 5'
    return paint()
  }
  if (e.target.closest('#save')) {
    if (!ready()) { msg.textContent = '還沒照 AI 給的值改完：刪 2 筆、加 5 筆'; return }
    msg.textContent = '✓ 已儲存，通常幾分鐘內開始生效'
    if (stage() === 'paste') guide.setAttribute('data-bw-stage', 'verify')
  }
})
paint()
