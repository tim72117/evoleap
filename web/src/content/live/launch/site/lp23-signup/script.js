// 只做主控台真的會發生的事:換頁只發生在註冊流程;其他按鈕在原頁打開選單、清單、表單
var urls = ['accounts.google.com/signin', 'console.cloud.google.com/freetrial', 'console.cloud.google.com/freetrial', 'console.cloud.google.com/welcome', 'accounts.google.com/o/oauth2/auth', 'accounts.google.com/signin/oauth/consent', 'docs.cloud.google.com/sdk/auth_success']
var guide = document.getElementById('guide')
var parts = document.querySelectorAll('#guide, .coach')
parts.forEach(function (part) {
  part.addEventListener('click', function (e) {
    var agree = e.target.closest('#agree')
    if (agree) {
      var on = agree.getAttribute('aria-pressed') !== 'true'
      agree.setAttribute('aria-pressed', String(on))
      if (on) guide.setAttribute('data-agreed', '')
      else guide.removeAttribute('data-agreed')
      return
    }
    // AI 對話送出第一件事:接下來換你登入(env-tabs 的 stages)
    if (e.target.closest('[data-ai]')) {
      if (guide.getAttribute('data-bw-stage') === 'ask') guide.setAttribute('data-bw-stage', 'login')
      return
    }
    var stage = e.target.closest('[data-stage]')
    if (stage) guide.setAttribute('data-bw-stage', stage.getAttribute('data-stage'))
    var sub = e.target.closest('[data-sub-set]')
    if (sub) {
      var url = sub.getAttribute('data-url')
      if (url) guide.setAttribute('data-bw-url', url)
      return guide.setAttribute('data-sub', sub.getAttribute('data-sub-set'))
    }
    var el = e.target.closest('[data-go]')
    // 條款沒勾,Continue 按不下去
    if (!el || (el.id === 't2' && !guide.hasAttribute('data-agreed'))) return
    var n = el.getAttribute('data-go')
    parts.forEach(function (p) { p.setAttribute('data-step', n) })
    guide.setAttribute('data-sub', '')
    guide.setAttribute('data-bw-url', urls[n - 1])
  })
})
