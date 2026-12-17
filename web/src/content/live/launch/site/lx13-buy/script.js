// 狀態寫在 .guide 的 data-*:step 畫面、bw-stage 走到哪一步(給腳本的互動點用)、renew/lock/priv/verified 設定開關。
var guide = document.getElementById('guide')
var urls = ['registrar-b.example/search', 'registrar-b.example/checkout', 'registrar-b.example/manage', 'mail.example/inbox']
function setSw(id, on) { var b = document.getElementById(id); if (b) b.setAttribute('aria-pressed', String(on)) }
function paint() {
  var on = function (k) { return guide.getAttribute('data-' + k) === 'on' }
  setSw('sw-renew', on('renew')); setSw('sw-lock', on('lock')); setSw('sw-priv', on('priv')); setSw('sw-priv2', on('priv'))
  var t = function (cls, ok, yes, no) { var el = guide.querySelector(cls); if (el) { el.textContent = ok ? yes : no; el.className = cls.slice(1) + ' ' + (ok ? 'good' : 'bad') } }
  t('.v-renew', on('renew'), '開', '關'); t('.v-lock', on('lock'), '開', '關'); t('.v-priv', on('priv'), '開', '還沒開')
  t('.v-mail', guide.getAttribute('data-verified') === 'on', '已驗證', '還沒驗證')
  // 隱私保護開了、信箱也驗證了:這一步做完,輪到 AI 再查一次
  if (guide.getAttribute('data-bw-stage') === 'fix' && on('priv') && guide.getAttribute('data-verified') === 'on') guide.setAttribute('data-bw-stage', 'verify')
}
guide.addEventListener('click', function (e) {
  var agree = e.target.closest('#agree')
  if (agree) {
    var yes = agree.getAttribute('aria-pressed') !== 'true'
    agree.setAttribute('aria-pressed', String(yes))
    if (yes) guide.setAttribute('data-agreed', ''); else guide.removeAttribute('data-agreed')
    return
  }
  // AI 對話送出第一件事:plan 之後換你買,review 之後換你補設定,verify 之後結束
  if (e.target.closest('[data-ai]')) {
    var s = guide.getAttribute('data-bw-stage')
    var next = { plan: 'buy', review: 'fix', verify: 'end' }[s]
    if (next) guide.setAttribute('data-bw-stage', next)
    return paint()
  }
  var sw = e.target.closest('[data-sw]')
  if (sw) {
    var key = { 'sw-renew': 'renew', 'sw-lock': 'lock', 'sw-priv': 'priv', 'sw-priv2': 'priv' }[sw.getAttribute('data-sw')]
    guide.setAttribute('data-' + key, guide.getAttribute('data-' + key) === 'on' ? 'off' : 'on')
    return paint()
  }
  var el = e.target.closest('[data-go]')
  if (!el || (el.id === 't2' && !guide.hasAttribute('data-agreed'))) return
  if (el.getAttribute('data-verify')) guide.setAttribute('data-verified', 'on')
  var stage = el.getAttribute('data-stage')
  if (stage && !(stage === 'buy' && guide.getAttribute('data-bw-stage') !== 'plan' && guide.getAttribute('data-bw-stage') !== 'buy')) guide.setAttribute('data-bw-stage', stage)
  var n = el.getAttribute('data-go')
  guide.setAttribute('data-step', n)
  guide.setAttribute('data-bw-url', urls[n - 1])
  if (n === '2' || n === '3') guide.setAttribute('data-bw-stage', guide.getAttribute('data-bw-stage'))
  paint()
})
paint()
