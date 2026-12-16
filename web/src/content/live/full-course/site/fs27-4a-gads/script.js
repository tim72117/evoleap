// 示範用的主控台:按鈕只換畫面,不會連到任何服務
const page = document.querySelector('.page')
// 順序互動模式:做到哪一步寫在 data-bw-stage(env-tabs 的 props.stages),提示詞只列這一步
const STAGES = ['api', 'oauth', 'level', 'auth', 'secret', 'test', 'end']
const advance = (from) => {
  if (page.getAttribute('data-bw-stage') === from) page.setAttribute('data-bw-stage', STAGES[STAGES.indexOf(from) + 1])
}
const apply = (k, v) => {
  page.dataset[k] = v
  if (k === 'enabled') advance('api')
  // 本人按了允許,授權才算完成
  if (k === 'v' && v === 'secrets') {
    page.dataset.authed = '1'
    advance('auth')
  }
}
page.addEventListener('click', (e) => {
  const signal = e.target.closest('[data-bw-signal]')
  if (signal) {
    const stage = page.getAttribute('data-bw-stage')
    // 啟用 API 會改專案:AI 停在確認卡,本人按了允許、AI 接著做,這一步才算完成
    if (signal.dataset.bwSignal === 'ai-ask') page.dataset.asked = '1'
    if (signal.dataset.bwSignal === 'ai-work' && stage !== 'auth') {
      if (stage === 'api') {
        if (!page.dataset.asked) return
        page.dataset.enabled = '1'
      }
      advance(stage)
    }
    // 終端機的登入指令打開瀏覽器,等本人按允許
    if (signal.dataset.bwSignal === 'term-done') {
      page.dataset.v = 'consent'
      page.setAttribute('data-bw-url', 'accounts.example.com/consent')
    }
    return
  }
  const set = e.target.closest('[data-set]')
  if (!set) return
  const [k, v] = set.dataset.set.split('=')
  if (set.dataset.url) page.setAttribute('data-bw-url', set.dataset.url)
  // 本人親手按的啟用、建立:先轉一下「進行中」;示範重播直接是完成的樣子
  if (e.isTrusted && (k === 'enabled' || k === 'client')) {
    page.dataset.busy = k
    setTimeout(() => {
      delete page.dataset.busy
      apply(k, v)
    }, 900)
    return
  }
  apply(k, v)
})
