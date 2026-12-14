const nameEl = document.getElementById('name');
const tldEl = document.getElementById('tld');
const wwwEl = document.getElementById('www');
const result = document.getElementById('result');
const pName = document.getElementById('pName');
const pTld = document.getElementById('pTld');
const pSub = document.getElementById('pSub');
const dSub = document.getElementById('dSub');
const list = document.getElementById('list');
const hint = document.getElementById('hint');
const byFirst = document.getElementById('byFirst');
const byTotal = document.getElementById('byTotal');
const yrsBox = document.getElementById('yrsBox');
const yearsEl = document.getElementById('years');

// 示範用的假登記簿：這幾個名字有人用了，太短的名字也當作被搶光了
const TAKEN = ['xiaosen', 'bakery', 'bread', 'cake', 'shop', 'store', 'home', 'demo', 'test'];
const SELLERS = [
  { n: '網域商甲', first: 330, renew: 380, priv: 0 },
  { n: '網域商乙', first: 350, renew: 350, priv: 0 },
  { n: '網域商丙', first: 99, renew: 690, priv: 300 },
];
let mode = 'first';

function note(s, extra) {
  const t = [];
  if (s.length > 16) t.push('名字有點長，名片上容易打錯。');
  if (/\d/.test(s)) t.push('有數字，唸給別人聽會不會弄錯？');
  if ((s.match(/-/g) || []).length >= 2) t.push('連字號太多，不好唸。');
  return (t.join('') + ' ' + extra).trim();
}

function check() {
  const s = nameEl.value.trim().toLowerCase();
  const full = s + '.' + tldEl.value;
  pName.textContent = s || '你的名字';
  pTld.textContent = tldEl.value;
  pSub.hidden = !wwwEl.checked;
  dSub.hidden = !wwwEl.checked;
  let state = 'empty', head = '輸入名字，看看有沒有人註冊', body = '結果是示範，真的要買，以網域商結帳頁為準。';
  if (s) {
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(s)) {
      state = 'bad'; head = '這個名字不能用'; body = '只能用英文、數字和連字號（-），開頭和結尾不能是連字號。';
    } else if (TAKEN.indexOf(s) >= 0 || s.length <= 5) {
      state = 'taken'; head = full + '　已被註冊'; body = note(s, '換一個名字，或換一個頂級網域。');
    } else {
      state = 'free'; head = full + '　查無登記'; body = note(s, '查無登記，不代表一定買得到，以結帳頁為準。');
    }
  }
  result.dataset.state = state;
  result.innerHTML = '<b></b><span></span>';
  result.firstChild.textContent = head;
  result.lastChild.textContent = body;
}

function draw() {
  const y = Number(yearsEl.value);
  const rows = SELLERS.map(function (s) {
    return { s: s, total: s.first + s.renew * (y - 1) + s.priv * y };
  });
  const key = mode === 'first' ? function (r) { return r.s.first; } : function (r) { return r.total; };
  rows.sort(function (a, b) { return key(a) - key(b); });
  list.innerHTML = '';
  rows.forEach(function (r, i) {
    const li = document.createElement('li');
    li.className = 'row' + (i === 0 ? ' best' : '');
    const priv = r.s.priv ? '隱私保護每年 ' + r.s.priv : '隱私保護免費';
    const badge = i === 0 ? '<span class="badge">' + (mode === 'first' ? '第一年最便宜' : y + ' 年總共最少') + '</span>' : '';
    const num = mode === 'first' ? r.s.first : r.total;
    li.innerHTML = '<div class="who">' + r.s.n + badge + '</div><div class="big">' + num + '<small>元</small></div><div class="det">第一年 ' + r.s.first + '　續約每年 ' + r.s.renew + '　' + priv + '</div>';
    list.appendChild(li);
  });
  byFirst.setAttribute('aria-pressed', String(mode === 'first'));
  byTotal.setAttribute('aria-pressed', String(mode === 'total'));
  yrsBox.hidden = mode === 'first';
  hint.textContent = mode === 'first'
    ? '這只是第一年的標價。網域是按年租用，你會一直續下去。'
    : '總共 ＝ 第一年 ＋ 續約 × （年數 − 1） ＋ 隱私保護 × 年數。價格是示範。';
}

['input', 'change'].forEach(function (ev) {
  nameEl.addEventListener(ev, check);
  tldEl.addEventListener(ev, check);
  wwwEl.addEventListener(ev, check);
});
byFirst.addEventListener('click', function () { mode = 'first'; draw(); });
byTotal.addEventListener('click', function () { mode = 'total'; draw(); });
yearsEl.addEventListener('change', draw);
check();
draw();
