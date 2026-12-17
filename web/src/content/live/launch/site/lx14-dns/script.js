var guide = document.getElementById('guide')
var seen = {}
function stage() { return guide.getAttribute('data-bw-stage') }
function setStage(s) { guide.setAttribute('data-bw-stage', s) }
function show(id) {
  guide.setAttribute('data-sel', id)
  guide.querySelectorAll('.rec').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rec') === id) })
  guide.querySelectorAll('.why').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-why') === id) })
}
guide.addEventListener('click', function (e) {
  if (e.target.closest('[data-ai]')) {
    // AI 回覆完:查完電話簿 → 換你讀每一行;問完 TTL → 換你自己查
    var next = { plan: 'records', ttl: 'check' }[stage()]
    if (next) {
      setStage(next)
      if (next === 'records') { guide.setAttribute('data-step', '2'); guide.setAttribute('data-bw-url', 'dns-records.md') }
    }
    return
  }
  var end = e.target.closest('[data-stage-set]')
  if (end) { setStage(end.getAttribute('data-stage-set')); return }
  var rec = e.target.closest('[data-rec]')
  if (rec) {
    var id = rec.getAttribute('data-rec')
    show(id)
    seen[id] = true
    if (stage() === 'records' && Object.keys(seen).length >= 5) setStage('ttl')
  }
})
