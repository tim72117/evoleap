const rows = document.querySelectorAll('.row');
rows.forEach((row) => {
  row.addEventListener('click', () => {
    const more = document.getElementById(row.getAttribute('aria-controls'));
    const open = row.getAttribute('aria-expanded') !== 'true';
    row.setAttribute('aria-expanded', String(open));
    more.hidden = !open;
  });
});

const lookup = document.getElementById('lookup');
const steps = ['s1', 's2', 's3'].map((id) => document.getElementById(id));
let timers = [];
lookup.addEventListener('click', () => {
  timers.forEach(clearTimeout);
  steps.forEach((s) => s.classList.remove('on'));
  timers = steps.map((s, i) => setTimeout(() => s.classList.add('on'), 250 + i * 700));
});

const WORDS = { 300: '5 分鐘', 3600: '1 小時', 86400: '1 天' };
const out = document.getElementById('ttl-out');
document.querySelectorAll('.chips button').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.chips button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    const s = b.dataset.s;
    out.textContent = 'TTL ' + s + ' 秒 = ' + WORDS[s] + '。你改了紀錄，別人最慢大約 ' + WORDS[s] + '，才會看到新的。';
  });
});
