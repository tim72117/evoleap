const $ = (id) => document.getElementById(id);
const fmt = (s) => (s >= 60 ? Math.floor(s / 60) + ' 分' + (s % 60 ? ' ' + (s % 60) + ' 秒' : '') : s + ' 秒');
let host, now, cache;

function render() {
  const age = now - cache.at;
  const fresh = age < cache.max;
  $('copyV').textContent = cache.v;
  $('hostV').textContent = host;
  $('hdrAge').textContent = $('maxage').value;
  $('copy').className = 'copy ' + (fresh ? 'fresh' : 'stale');
  $('meterFill').style.width = (cache.max ? Math.min(100, (age / cache.max) * 100) : 100) + '%';
  $('age').textContent = '副本存了 ' + fmt(age) + '，期限 ' + (cache.max ? fmt(cache.max) : '0 秒');
  $('state').textContent = fresh ? '期限內：直接用副本，不問主機' : '過期了：下次要問主機';
}
function say(kind, text) {
  const r = $('result');
  r.className = 'result ' + kind;
  r.textContent = text;
}
function init() {
  host = 1;
  now = 0;
  cache = { v: 1, at: -60, max: 600 };
  $('maxage').value = '600';
  render();
  say('info', '一開始：阿哲一分鐘前打開過網站，手機存了第 1 版的副本。');
}
function load(hard) {
  const fresh = now - cache.at < cache.max;
  if (!hard && fresh) {
    const stale = cache.v !== host;
    say('copy', '畫面來自「副本」：第 ' + cache.v + ' 版，沒有問主機。' + (stale ? '主機已經是第 ' + host + ' 版，但副本還沒過期，所以看到的是舊的。' : ''));
  } else {
    cache = { v: host, at: now, max: +$('maxage').value };
    say('host', '向主機要了一份：第 ' + host + ' 版。' + (hard ? '強制重新整理，跳過副本。' : '副本過期了，所以重新問主機。') + '副本換成新的。');
  }
  render();
}
$('publish').addEventListener('click', () => {
  host++;
  render();
  say('info', '主機發布了第 ' + host + ' 版。阿哲手機裡的副本不會自己更新。');
});
$('open').addEventListener('click', () => load(false));
$('hard').addEventListener('click', () => load(true));
$('wait5').addEventListener('click', () => {
  now += 300;
  render();
  say('info', '時間過了 5 分鐘。');
});
$('maxage').addEventListener('change', () => {
  render();
  say('info', '之後主機回應網頁時，保存期限會改成 ' + $('maxage').value + ' 秒（已經存的副本不變）。');
});
$('reset').addEventListener('click', init);
init();
