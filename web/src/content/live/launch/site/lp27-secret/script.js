var arch = document.getElementById('arch')
var say = document.getElementById('say')
var dot = document.getElementById('dot')
var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
var P = {"ask": [[12, 21], [12, 45]], "y1": [[20, 46], [42, 21]], "y2": [[22, 50], [32, 33], [78, 33], [84, 21]], "tbl": [[14, 8], [14, 3], [85, 3], [85, 8]], "report": [[12, 21], [12, 45]]}
var TEXT = {"ai": "AI 幫你設定，重要的步驟先問你", "you": "花錢、密碼、改雲端設定，由你決定", "secret": "密鑰放這裡，加密保管", "sql": "預約存在這裡"}
// 一步只演一條線。gate: you = 只有你能做;ask = AI 動手前先問你
var STEPS = [
  {"sec": 1, "w": "ask", "w2": "y1", "gate": "you", "cmd": "secret", "stage": "secret", "say": "放 Secret：密碼的值由你放", "on": ["ai", "you"], "on2": ["you", "secret"]},
  {"sec": 1, "w": "ask", "w2": "y2", "gate": "ask", "ok": "sql", "stage": "sql", "say": "建資料庫：會花錢，先問你", "on": ["ai", "you"], "on2": ["you", "sql"]},
  {"sec": 1, "w": "ask", "w2": "tbl", "gate": "you", "cmd": "auth", "stage": "auth", "ok": "tbl", "say": "連線授權：由你自己按", "on": ["ai", "you"], "on2": ["ai", "sql"]},
  {"sec": 1, "w": "report", "say": "AI 驗證後回報你", "on": ["ai", "you"]}
]
var NODES = ["ai", "you", "secret", "sql"]
var OK = { secret: 1, sql: 2 }
var step = 0, passed = false, auto = false, timer = 0, raf = 0
function stop() { clearTimeout(timer); cancelAnimationFrame(raf) }
function $(sel) { return arch.querySelector(sel) }
function current() { var s = STEPS[step - 1]; return passed && s.w2 ? s.w2 : s.w }
// 這條線在目前段落的狀態:now 正在演、done 演過、todo 還沒到、off 不屬於這一段
function state(w) {
  if (!step) return 'off'
  if (w === current()) return 'now'
  var sec = STEPS[step - 1].sec, found = 'off'
  for (var i = 0; i < STEPS.length; i++) {
    var s = STEPS[i]
    if (s.sec !== sec || (s.w !== w && s.w2 !== w)) continue
    if (i + 1 < step || (i + 1 === step && passed && s.w === w)) return 'done'
    found = 'todo'
  }
  return found
}
function toggle(el, st) { ['now', 'done', 'todo', 'off'].forEach(function (c) { el.classList.toggle(c, c === st) }) }
function marks(done) {
  var s = STEPS[step - 1], lit = passed && s.on2 ? s.on2 : s.on
  NODES.forEach(function (n) {
    var el = $('#n-' + n)
    el.classList.toggle('ok', !!OK[n] && done >= OK[n])
    el.classList.toggle('now', lit.indexOf(n) >= 0)
  })
  Object.keys(P).forEach(function (w) {
    var el = $('#w-' + w)
    toggle(el, state(w))
    el.style.strokeDashoffset = 0
  })
  arch.querySelectorAll('.tag').forEach(function (t) {
    var sec = t.getAttribute('data-sec'), gk = t.getAttribute('data-gk')
    var hide = (sec && Number(sec) !== s.sec) || (gk && gk !== s.gate)
    toggle(t, hide ? 'todo' : state(t.getAttribute('data-w')))
  })
}
function finish() {
  arch.classList.remove('sending')
  marks(step)
  arch.setAttribute('data-phase', 'done')
  if (auto && step < STEPS.length && STEPS[step].sec === STEPS[step - 1].sec) timer = setTimeout(function () { run(step + 1) }, 1500)
}
// 訊號沿目前那條線走,走完呼叫 end
function send(end, back) {
  var s = STEPS[step - 1], w = current(), pts = back ? (s.path || P[w]).slice().reverse() : s.path || P[w], line = $('#w-' + w)
  cancelAnimationFrame(raf)
  if (still) return end()
  arch.classList.add('sending')
  var t0 = performance.now(), ms = Math.max(1700, Math.min(2600, (pts.length - 1) * 700))
  function frame(t) {
    var k = Math.max(0, Math.min(1, (t - t0) / ms)), p = k * (pts.length - 1)
    var i = Math.min(pts.length - 2, Math.floor(p)), q = p - i
    dot.style.left = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q + '%'
    dot.style.top = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q + '%'
    line.style.strokeDashoffset = -((t - t0) / 40) % 16
    if (k < 1) raf = requestAnimationFrame(frame)
    else end()
  }
  raf = requestAnimationFrame(frame)
}
// 要 AI 做的步驟跟著 AI 的實際進度走:先是你交代任務(task),AI 收到了(work),停下來問你(ask,圖上是 wait),做完才亮(approve)
function label(text) { var t = $('.tag[data-gk="ask"]'); if (t) t.textContent = text }
function toTask(n) {
  var s = STEPS[n - 1]
  arch.setAttribute('data-gatekind', 'ask')
  arch.setAttribute('data-cmd', '')
  arch.setAttribute('data-phase', 'send')
  say.textContent = s.say.split('：')[0] + '：交代任務給 AI'
  label('你交代')
  var button = $('#ask')
  button.textContent = '到 AI 送出'
  button.setAttribute('data-bw-press', 'et:pane:ai')
  send(function () {
    arch.classList.remove('sending')
    arch.setAttribute('data-phase', 'task')
  }, true)
}
function ai(state) {
  // 學員直接到 AI 分頁送出(圖還沒開始演):從現在要做的那一步接上
  if (!step) for (var i = 0; i < STEPS.length; i++) if (STEPS[i].stage === arch.getAttribute('data-bw-stage')) { run(i + 1); break }
  var s = STEPS[step - 1]
  if (!s) return
  // 這一步還在跑指令或剛確認完,學員已經把任務送出:接到下一步
  var mine = !passed && (s.gate === 'ask' || (s.cmd === 'auth' && arch.getAttribute('data-phase') !== 'wait'))
  if (!mine) {
    if (!STEPS[step] || STEPS[step].gate !== 'ask') return
    run(step + 1)
    s = STEPS[step - 1]
  }
  if (state === 'stop') return toTask(step)
  stop()
  arch.classList.remove('sending')
  dot.style.opacity = ''
  var asking = state === 'ask'
  arch.setAttribute('data-gatekind', 'ask')
  arch.setAttribute('data-phase', asking ? 'wait' : 'work')
  label(asking ? '問你' : '你交代')
  say.textContent = asking ? s.say : s.say.split('：')[0] + '：AI 處理中'
  var button = $('#ask')
  button.textContent = '到 AI 按允許'
  button.setAttribute('data-bw-press', 'et:pane:ai')
}
// 請求走到「你」之後停著,等按確認
function waiting() {
  arch.classList.remove('sending')
  arch.setAttribute('data-phase', 'wait')
}
// 主幹走到哪一步(AI 分頁、終端機跟著換):從第 from 步起,第一個要人回應的那一步;沒有了就是 end
function mark(from) {
  for (var i = from; i < STEPS.length; i++) if (STEPS[i].stage) return arch.setAttribute('data-bw-stage', STEPS[i].stage)
  arch.setAttribute('data-bw-stage', 'end')
}
function run(n) {
  stop()
  step = n
  passed = false
  mark(n - 1)
  var s = STEPS[n - 1]
  arch.classList.remove('sending')
  marks(n - 1)
  arch.setAttribute('data-sec', s.sec)
  say.textContent = s.say
  arch.setAttribute('data-gatekind', s.gate || '')
  arch.setAttribute('data-cmd', s.cmd || '')
  $('#gate').removeAttribute('data-bw-press')
  $('.tag[data-w="y1"]').textContent = '你放值'
  arch.setAttribute('data-ok', s.ok || '')
  // 要你在終端機做的步驟:放密鑰、連線授權,共用同一顆按鈕
  $('#cmd').textContent = s.cmd === 'auth' ? '到終端機授權' : '到終端機設密鑰'
  if (s.cmd) $('#cmd').setAttribute('data-bw-press', 'et:pane:term')
  if (s.gate === 'ask') return toTask(n)
  arch.setAttribute('data-phase', s.gate ? 'wait' : 'send')
  send(s.gate ? waiting : finish)
}
// 要你打指令:按鈕(data-bw-press)只切到終端機分頁,指令由學員在命令列挑、送出;跑完(term-done 訊號)才演下一段
function keying() {
  stop()
  arch.classList.remove('sending')
  arch.setAttribute('data-phase', 'keying')
}
function playKey() {
  stop()
  // 授權跑完:等你按「我做好了」,AI 才接著建資料表(訊號線等 AI 做完才走)
  if (STEPS[step - 1].cmd === 'auth') {
    say.textContent = '授權好了，按「我做好了」'
    arch.setAttribute('data-bw-stage', 'tables')
    arch.setAttribute('data-phase', 'confirm')
    $('#gate').setAttribute('data-bw-press', 'et:pane:ai')
    return
  }
  passed = true
  mark(step)
  marks(step - 1)
  $('.tag[data-w="y1"]').textContent = '密鑰 ••••••'
  say.textContent = '密鑰存進 Secret Manager（值遮住）'
  arch.setAttribute('data-phase', 'send')
  send(function () {
    arch.classList.remove('sending')
    marks(step)
    arch.setAttribute('data-phase', 'confirm')
    // 按「我做好了」:切到 AI 分頁,把下一句放進輸入框(第 1 個任務:建資料庫)
    $('#gate').setAttribute('data-bw-press', 'et:pane:ai')
  })
}
// AI 分頁裡按了允許、AI 回完結果:切回這裡,演那一步「你 → 服務」
// still:示範用(data-still),演完這一步就停,下一步等腳本自己點
function approve(key, still) {
  for (var i = 0; i < STEPS.length; i++) if (STEPS[i].ok === key) break
  if (i === STEPS.length || (step === i + 1 && passed)) return
  stop()
  step = i + 1
  passed = true
  mark(i + 1)
  var s = STEPS[i]
  arch.classList.remove('sending')
  marks(i)
  arch.setAttribute('data-sec', s.sec)
  arch.setAttribute('data-ok', s.ok)
  arch.setAttribute('data-gatekind', s.gate)
  arch.setAttribute('data-phase', 'send')
  say.textContent = s.cmd === 'auth' ? '資料表建好了' : s.say.split('：')[0] + '：你允許了'
  timer = setTimeout(function () {
    auto = !still
    send(function () {
      finish()
      // 下一步是新的一段、又要你回應:接著停在那裡等你
      if (!still && STEPS[step] && STEPS[step].gate && STEPS[step].sec !== STEPS[step - 1].sec) timer = setTimeout(function () { run(step + 1) }, 2200)
    })
  }, 700)
}
arch.addEventListener('click', function (e) {
  function hit(a) { return e.target.closest('[' + a + ']') }
  var v = hit('data-v'), c = hit('data-s')
  if (v) {
    auto = true
    for (var n = 0; n < STEPS.length; n++) if (STEPS[n].sec === Number(v.getAttribute('data-v'))) return run(n + 1)
  }
  if (c) { auto = false; return run(Number(c.getAttribute('data-s'))) }
  // 互動模式接手:圖停在還沒開始的話,從現在要做的那一步開始
  if (hit('data-go')) {
    if (!step) for (var k = 0; k < STEPS.length; k++) if (STEPS[k].stage === arch.getAttribute('data-bw-stage')) { auto = true; return run(k + 1) }
    auto = true
    return
  }
  var told = hit('data-ai')
  if (told) return ai(told.getAttribute('data-ai'))
  // 指令跑完了(從圖上的按鈕,或學員直接到終端機挑指令送出):演這一步
  if (hit('data-term')) {
    var at = STEPS[step - 1]
    if (!(at && at.cmd && !passed)) {
      var n = step
      while (n < STEPS.length && !STEPS[n].cmd) n++
      if (n === STEPS.length) return
      run(n + 1)
    }
    return playKey()
  }
  var ok = hit('data-ok')
  if (ok && ok !== arch) return approve(ok.getAttribute('data-ok'), ok.hasAttribute('data-still'))
  if (hit('data-key')) {
    if (step && !passed && STEPS[step - 1].gate === 'ask') return arch.setAttribute('data-asked', String(Date.now()))
    if (step && !passed && STEPS[step - 1].cmd) keying()
    return
  }
  if (hit('data-gate')) {
    if (step && STEPS[step - 1].cmd) {
      var phase = arch.getAttribute('data-phase')
      if (phase !== 'confirm') return passed ? undefined : playKey()
      arch.setAttribute('data-phase', 'done')
      // 授權確認完:下一件事是把任務交代給 AI(建資料表),停在那裡等你送出
      if (STEPS[step - 1].cmd === 'auth') {
              return toTask(step)
      }
      if (auto) timer = setTimeout(function () { run(step + 1) }, 1500)
      return
    }
    if (!step || passed || !STEPS[step - 1].gate) return
    stop()
    passed = true
    marks(step - 1)
    arch.setAttribute('data-phase', 'send')
    return send(finish)
  }
  var el = hit('data-k')
  if (el) say.textContent = TEXT[el.getAttribute('data-k')]
})
