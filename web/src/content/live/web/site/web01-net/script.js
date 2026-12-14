// 開關：點 [data-set="鍵=值 鍵=值"] 把 .page 的 data-鍵 設成值，畫面只由點過哪些東西決定。
var page = document.querySelector('.page');
function get(k) { return page.getAttribute('data-' + k); }
function put(k, v) { page.setAttribute('data-' + k, v); }
page.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-set]') : null;
  if (!b) return;
  b.getAttribute('data-set').split(' ').forEach(function (pair) {
    var i = pair.indexOf('=');
    put(pair.slice(0, i), pair.slice(i + 1));
  });
  if (typeof render === 'function') render();
});

var addr = document.querySelector('#addr');
function q(id) { return document.querySelector('#' + id); }
function file() { return get('path') === 'menu' ? '/menu' : '/'; }
function render() {
  var s = get('step'), menu = get('path') === 'menu';
  var after = ['resolved', 'requested', 'responded', 'rendered'].indexOf(s) >= 0;
  if (after) put('known', 'yes');
  // 閒置時不動網址列：使用者（或示範）打到一半的字要留著
  if (s !== 'idle') addr.value = menu ? 'www.example.com/menu' : 'www.example.com';
  q('ip').textContent = get('known') === 'yes' ? '93.184.216.34' : '還不知道';
  var who = '', msg = '';
  if (s === 'idle') { who = '等你輸入'; msg = '在網址列打上網址，按「前往」'; }
  if (s === 'entered') { who = '瀏覽器'; msg = get('known') === 'yes' ? '我記得 IP，可以直接送出請求' : '知道網站名字，還不知道它在哪裡'; }
  if (s === 'asking') { who = '瀏覽器 → DNS'; msg = 'www.example.com 的 IP 是多少？'; }
  if (s === 'resolved') { who = 'DNS → 瀏覽器'; msg = 'IP 是 93.184.216.34'; }
  if (s === 'requested') { who = '瀏覽器 → 伺服器（請求）'; msg = 'GET ' + file(); }
  if (s === 'responded') { who = '伺服器 → 瀏覽器（回應）'; msg = menu ? '404 Not Found' : '200 OK + index.html'; }
  if (s === 'rendered') { who = '瀏覽器'; msg = '照著收到的檔案，把畫面畫出來'; }
  q('who').textContent = who;
  q('msg').textContent = msg;
  var v = q('pageview');
  if (s === 'rendered') v.innerHTML = menu ? '<div class="big">404</div><div class="sm">Not Found：找不到這一頁</div>' : '<div class="big">歡迎光臨</div><div class="sm">這是伺服器上的 index.html，瀏覽器把它畫成你看到的畫面。</div>';
  else v.textContent = '（畫面還是空的）';
}
function advance() {
  var s = get('step');
  if (s === 'entered') put('step', get('known') === 'yes' ? 'requested' : 'asking');
  else if (s === 'asking') put('step', 'resolved');
  else if (s === 'resolved') put('step', 'requested');
  else if (s === 'requested') put('step', 'responded');
  else if (s === 'responded') put('step', 'rendered');
}
q('next').addEventListener('click', function () { advance(); render(); });
q('go').addEventListener('click', function () {
  if (!addr.value.trim()) return;
  put('path', addr.value.indexOf('/menu') >= 0 ? 'menu' : 'home');
  put('step', 'entered');
  render();
});
render();
