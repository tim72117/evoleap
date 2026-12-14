const $ = (id) => document.getElementById(id);
const views = ['v-search', 'v-checkout', 'v-pay', 'v-done', 'v-manage'];
const state = { domain: '', first: 0, renew: 0, years: 1, privacy: false, verified: false };
const money = (n) => '$' + n.toLocaleString('en-US');

function show(id) {
  for (const v of views) $(v).hidden = v !== id;
}

$('go').addEventListener('click', () => {
  $('results').hidden = false;
});

for (const row of document.querySelectorAll('.row')) {
  row.querySelector('.add').addEventListener('click', () => {
    for (const r of document.querySelectorAll('.row')) {
      const b = r.querySelector('.add');
      const mine = r === row;
      b.textContent = mine ? '已加入' : 'Add to Cart';
      b.classList.toggle('done', mine);
    }
    state.domain = row.dataset.d;
    state.first = Number(row.dataset.first);
    state.renew = Number(row.dataset.renew);
    $('cartText').textContent = '購物車：' + state.domain;
    $('cartbar').hidden = false;
  });
}

function total() {
  return state.first + state.renew * (state.years - 1);
}
function refreshTotal() {
  $('total').textContent = money(total());
}

$('tocheckout').addEventListener('click', () => {
  $('coDomain').textContent = state.domain;
  refreshTotal();
  show('v-checkout');
});

$('years').addEventListener('change', () => {
  state.years = Number($('years').value);
  refreshTotal();
});

function setStatus(el, on, onText, offText) {
  el.textContent = on ? onText : offText;
  el.className = on ? 'on' : 'off';
}
function refreshManage() {
  $('mDomain').textContent = state.domain;
  setStatus($('mRenew'), $('opt-renew').checked, '開', '關');
  setStatus($('mLock'), true, '鎖住', '未鎖');
  setStatus($('mPrivacy'), state.privacy, '開', '關');
  setStatus($('mMail'), state.verified, '已驗證', '未驗證');
  $('turnPrivacy').hidden = state.privacy;
  $('verify').hidden = state.verified;
  $('mailBanner').hidden = state.verified;
}

$('confirm').addEventListener('click', () => show('v-pay'));

$('pay').addEventListener('click', () => {
  state.privacy = $('opt-privacy').checked;
  show('v-done');
});

$('tomanage').addEventListener('click', () => {
  refreshManage();
  show('v-manage');
});

$('turnPrivacy').addEventListener('click', () => {
  state.privacy = true;
  refreshManage();
});

$('verify').addEventListener('click', () => {
  state.verified = true;
  refreshManage();
});

$('home').addEventListener('click', () => {
  state.domain = '';
  state.first = 0;
  state.renew = 0;
  state.years = 1;
  state.privacy = false;
  state.verified = false;
  $('years').value = '1';
  $('opt-renew').checked = true;
  $('opt-privacy').checked = true;
  $('results').hidden = true;
  $('cartbar').hidden = true;
  for (const b of document.querySelectorAll('.add')) {
    b.textContent = 'Add to Cart';
    b.classList.remove('done');
  }
  show('v-search');
});
