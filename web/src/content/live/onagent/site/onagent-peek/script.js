function drawCalls() {
  const fmt = (v) => Array.isArray(v) ? (v.length ? '[ ' + v.map(fmt).join(', ') + ' ]' : '[]') : v && typeof v === 'object' ? (Object.keys(v).length ? '{ ' + Object.keys(v).map((k) => k + ': ' + fmt(v[k])).join(', ') + ' }' : '{}') : typeof v === 'string' ? '"' + v + '"' : String(v);
  document.getElementById('log').innerHTML = calls.length
    ? calls.slice(-4).map((c) => '<div class="call"><b>' + c.name + '</b><div><i>參數</i>' + fmt(c.args) + '</div><div><i>回傳</i>' + fmt(c.result) + '</div></div>').join('')
    : '<p class="hint">還沒有工具呼叫。到「完成品」點一句問話，看 AI 助理叫了哪個工具。</p>';
}
const TIMES = ['10am', '11am', '1pm', '2pm', '3pm'];
const COLORS = { Amy: '#2f8a53', Jordan: '#3f7cc9', Priya: '#c9578f' };
const DAYS = [['Mon', 14, {}], ['Tue', 15, { '10am': ['Amy', 1], '2pm': ['Jordan', 0] }], ['Wed', 16, { '11am': ['Amy', 0], '2pm': ['Priya', 1] }], ['Thu', 17, { '10am': ['Jordan', 1], '3pm': ['Priya', 0] }], ['Fri', 18, { '2pm': ['Amy', 0], '3pm': ['Priya', 1] }], ['Sat', 19, { '11am': ['Jordan', 1], '1pm': ['Priya', 1] }], ['Sun', 20, {}]];
const Q = { wed: 'Amy 星期三有空嗎？', tue: 'Amy 星期二有空嗎？', book: '幫我訂', mine: '我有哪些預約？', cancel: '取消' };
const HELLO = '嗨！我是 Acme 沙龍的預約 AI 助理。歡迎問我這週誰有空檔，或任何跟預約有關的問題。';
const CUSTOMER = 'Jordan Lee';
let mine = [];
let pending = null;
let msgs = [['ai', HELLO]];
let calls = [];

const slotId = (d, t) => '2026-09-' + d + '-' + t;
const find = (id) => { const d = DAYS.find((x) => id.indexOf('2026-09-' + x[1] + '-') === 0); const t = id.slice(11); return { d: d, t: t, who: d[2][t][0] }; };
const isBooked = (d, t) => !!d[2][t][1] || mine.includes(slotId(d[1], t));
const myList = () => DAYS.flatMap((d) => TIMES.filter((t) => mine.includes(slotId(d[1], t))).map((t) => ({ slotId: slotId(d[1], t), day: d[0], time: t, stylist: d[2][t][0] })));

function ask(q) {
  const call = (name, args, result) => calls.push({ name: name, args: args, result: result });
  let reply = '';
  if (q === 'wed' || q === 'tue') {
    const num = q === 'wed' ? 16 : 15;
    const zh = q === 'wed' ? '星期三' : '星期二';
    const d = DAYS.find((x) => x[1] === num);
    const slots = TIMES.filter((t) => d[2][t] && d[2][t][0] === 'Amy').map((t) => ({ time: t, stylist: 'Amy', available: !isBooked(d, t) }));
    call('get_today_date', { format: 'date' }, { isoDate: '2026-09-14' });
    call('check_availability', { date: '2026-09-' + num, stylist: 'Amy' }, { slots: slots });
    const open = slots.filter((s) => s.available);
    pending = open.length ? slotId(num, open[0].time) : null;
    reply = open.length
      ? '有的，' + zh + '有空檔：\n' + open.map((s) => '• ' + d[0] + ', ' + s.time + ', Amy').join('\n') + '\n要幫你訂嗎？'
      : zh + ' Amy 沒有空檔，' + slots.map((s) => d[0] + ', ' + s.time).join('、') + ' 已經被預約了。';
  } else if (q === 'book') {
    if (!pending) reply = '想訂哪個時段呢？先問我誰有空檔吧。';
    else {
      const s = find(pending);
      call('book_appointment', { slotId: pending, action: 'book' }, { booked: true, time: s.t, stylist: s.who, customer: CUSTOMER });
      mine = mine.concat(pending);
      pending = null;
      reply = '訂好了，' + CUSTOMER + '：\n• ' + s.d[0] + ', ' + s.t + ', ' + s.who;
    }
  } else if (q === 'mine') {
    const list = myList();
    call('get_my_appointments', {}, { appointments: list });
    reply = list.length ? '你目前的預約：\n' + list.map((a) => '• ' + a.day + ', ' + a.time + ', ' + a.stylist).join('\n') : '你目前沒有預約。';
  } else {
    const list = myList();
    call('get_my_appointments', {}, { appointments: list });
    const target = list[list.length - 1];
    if (!target) reply = '你名下沒有可以取消的預約。';
    else {
      call('book_appointment', { slotId: target.slotId, action: 'cancel' }, { cancelled: true, time: target.time, stylist: target.stylist });
      mine = mine.filter((id) => id !== target.slotId);
      pending = null;
      reply = '已經取消：\n• ' + target.day + ', ' + target.time + ', ' + target.stylist;
    }
  }
  msgs.push(['user', Q[q]], ['ai', reply]);
  draw();
}

function draw() {
  document.getElementById('days').innerHTML = '<tr><th></th>' + DAYS.map((d) => '<th>' + d[0] + '<b>' + d[1] + '</b></th>').join('') + '</tr>';
  document.getElementById('week').innerHTML = TIMES.map((t) => '<tr><td class="t">' + t + '</td>' + DAYS.map((d) => {
    const c = d[2][t];
    if (!c) return '<td></td>';
    const own = mine.includes(slotId(d[1], t));
    const cls = own ? 'who mine' : c[1] ? 'who booked' : 'who';
    return '<td><span class="' + cls + '" style="border-color:' + COLORS[c[0]] + '">' + c[0] + '<small>' + (own ? '你訂的' : c[1] ? '已預約' : '有空') + '</small></span></td>';
  }).join('') + '</tr>').join('');
  document.getElementById('thread').innerHTML = msgs.slice(-6).map((m) => '<p class="msg ' + m[0] + '">' + m[1] + '</p>').join('');
  if (typeof drawCalls === 'function') drawCalls();
}

Object.keys(Q).forEach((k) => document.getElementById('q-' + k).addEventListener('click', () => ask(k)));
document.getElementById('again').addEventListener('click', () => { mine = []; pending = null; msgs = [['ai', HELLO]]; calls = []; draw(); });
const pick = (ids, on, show) => ids.forEach((id) => {
  document.getElementById(show[0] + id).classList.toggle('on', id === on);
  document.getElementById(show[1] + id).hidden = id !== on;
});
['app', 'peek', 'code'].forEach((t) => document.getElementById('tab-' + t).addEventListener('click', () => pick(['app', 'peek', 'code'], t, ['tab-', 'view-'])));
['tool', 'handler', 'steps'].forEach((s) => document.getElementById('sec-' + s).addEventListener('click', () => pick(['tool', 'handler', 'steps'], s, ['sec-', 'src-'])));
['name', 'description', 'parameters'].forEach((m) => document.getElementById('mk-' + m).addEventListener('click', () => {
  ['name', 'description', 'parameters'].forEach((n) => document.getElementById('mk-' + n).classList.toggle('on', n === m));
  document.querySelectorAll('[data-part]').forEach((el) => el.classList.toggle('hl', el.getAttribute('data-part') === m));
}));
draw();
