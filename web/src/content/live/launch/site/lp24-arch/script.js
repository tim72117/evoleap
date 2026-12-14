var arch = document.getElementById('arch')
var say = document.getElementById('say')
var dot = document.getElementById('dot')
var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
var P = {"report": [[10, 21], [10, 37]], "local": [[10, 21], [10, 37]], "ask": [[10, 21], [10, 37]], "y1": [[18, 40], [46, 19]], "y2": [[18, 38], [24, 27], [76, 27], [80, 21]], "y3": [[18, 43], [30, 43]], "ci": [[50, 43], [62, 43]], "deploy": [[74, 49], [65, 78]], "p4": [[43, 80], [24, 60], [24, 24], [18, 18]], "boot": [[56, 21], [56, 78]], "req": [[19, 81], [42, 81]], "db": [[70, 84], [92, 84], [92, 21]], "res": [[42, 87], [19, 87]]}
var TEXT = {"ai": "AI 幫你設定、監看，重要的步驟先問你", "you": "花錢、上線、密碼的值，由你決定", "visitor": "客人打開網站、送出預約", "secret": "密碼放這裡，Cloud Run 啟動時才讀", "sql": "預約存在這裡", "git": "程式推到這裡", "ci": "自動打包成映像檔，裡面沒有金鑰", "run": "後端在這裡跑"}
// 一步只演一條線。gate: you = 只有你能做;ask = AI 動手前先問你
var STEPS = [
  {"sec": 1, "w": "ask", "w2": "y1", "gate": "you", "cmd": "secret", "say": "放 Secret：密碼的值由你放", "on": ["ai", "you"], "on2": ["you", "secret"]},
  {"sec": 1, "w": "ask", "w2": "y2", "gate": "ask", "ok": "sql", "say": "建資料庫：會花錢，先問你", "on": ["ai", "you"], "on2": ["you", "sql"]},
  {"sec": 2, "w": "ask", "w2": "local", "gate": "ask", "ok": "pack", "stage": "pack", "say": "打包食譜：請 AI 寫 Dockerfile", "on": ["ai", "you"], "on2": ["ai", "you"]},
  {"sec": 2, "w": "ask", "w2": "y3", "gate": "ask", "ok": "push", "stage": "push", "say": "提交推送：會上線，先問你", "on": ["ai", "you"], "on2": ["you", "git"]},
  {"sec": 2, "w": "ci", "say": "CI/CD 打包映像檔（不含金鑰）", "on": ["git", "ci"]},
  {"sec": 2, "w": "deploy", "say": "部署到 Cloud Run", "on": ["ci", "run"]},
  {"sec": 2, "w": "p4", "say": "AI 監看部署狀態", "on": ["run", "ai"]},
  {"sec": 2, "w": "report", "say": "AI 回報你：部署成功", "on": ["ai", "you"]},
  {"sec": 3, "w": "deploy", "say": "CI/CD 觸發部署到 Cloud Run", "on": ["ci", "run"]},
  {"sec": 3, "w": "boot", "say": "啟動：讀資料庫密碼", "on": ["secret", "run"]},
  {"sec": 3, "w": "req", "say": "訪客送出請求", "on": ["visitor", "run"]},
  {"sec": 3, "w": "db", "say": "後端查寫資料庫", "on": ["run", "sql"], "path": [[70, 84], [92, 84], [92, 21], [92, 84], [70, 84]]},
  {"sec": 3, "w": "res", "say": "回應訪客", "on": ["run", "visitor"]},
  {"sec": 3, "w": "p4", "say": "AI 查紀錄、監看", "on": ["run", "ai"]}
]
var NODES = ["ai", "you", "visitor", "secret", "sql", "git", "ci", "run"]
var OK = { secret: 1, sql: 2, git: 4, ci: 5, run: 6, visitor: 11 }
// 這一課不演「設定」段:步驟留著只為了編號(s-3 起是建置)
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
    el.classList.toggle('pending', n === 'run' && done >= 4 && done <= 5)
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
  passed = true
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
